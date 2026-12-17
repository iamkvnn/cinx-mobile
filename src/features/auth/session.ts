import * as SecureStore from "expo-secure-store";
import { AppState } from "react-native";
import type { TokenResponse } from "@/shared/api/auth-types";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { configureHttpAuth } from "@/shared/api/http";
import { useAuthStore, type Session, type SessionUser } from "./auth-store";
import { decodeAccessToken } from "./claims";
import { googleSignOut } from "./google";

/** One small JSON (a refresh token is opaque and short): the access token never leaves memory. */
const SESSION_KEY = "cinx.auth.session";
// Keycloak-era keys, dropped on the first start of this version
const LEGACY_KEYS = ["cinx.auth.refresh", "cinx.auth.id"];

/** Renew this long before the access token ends, so a request never leaves with a dead one. */
const RENEW_AHEAD_S = 60;
/** A token with less left than this is not sent: the 401 path renews it. */
const USABLE_S = 5;
const RETRY_MS = 15_000;
/** A refresh this recent already answered the 401 that asks for another. */
const FRESH_MS = 3_000;
const LOGOUT_WAIT_MS = 4_000;

type Stored = { refreshToken: string; sessionId: string; user: SessionUser; refreshExpiresAt: number };

const now = () => Date.now() / 1000;

async function readStored(): Promise<Stored | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    const value = raw ? (JSON.parse(raw) as Partial<Stored>) : null;
    return value && typeof value.refreshToken === "string" && typeof value.sessionId === "string" && value.user ? (value as Stored) : null;
  } catch {
    return null;
  }
}

async function persist(session: Session | null, refreshExpiresIn = 0) {
  try {
    if (!session) return await SecureStore.deleteItemAsync(SESSION_KEY);
    const stored: Stored = { refreshToken: session.refreshToken, sessionId: session.sessionId, user: session.user, refreshExpiresAt: now() + refreshExpiresIn };
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(stored));
  } catch (error) {
    console.warn("session storage failed", error);
  }
}

/** The session a sign-in or a refresh answer makes. The token's own `exp` outranks the clock-relative `expiresIn`. */
function sessionOf(tokens: TokenResponse): Session {
  const exp = decodeAccessToken(tokens.accessToken)?.exp;
  return {
    accessToken: tokens.accessToken,
    expiresAt: exp ?? now() + tokens.expiresIn,
    refreshToken: tokens.refreshToken,
    sessionId: tokens.sessionId,
    user: { id: tokens.user.id, email: tokens.user.email, name: tokens.user.name, roles: tokens.user.roles },
  };
}

let timer: ReturnType<typeof setTimeout> | undefined;

function apply(session: Session | null) {
  useAuthStore.getState().setSession(session);
  schedule();
}

/** Arms the renewal shortly before the access token ends; a timer sleeps in the background, so AppState checks too. */
function schedule() {
  clearTimeout(timer);
  const session = useAuthStore.getState().session;
  if (!session) return;
  const wait = Math.max(1, session.expiresAt - RENEW_AHEAD_S - now()) * 1000;
  timer = setTimeout(() => {
    void refreshSession().then((token) => {
      // a failed network keeps the session: try again soon, while the old token may still serve
      if (!token && useAuthStore.getState().session) timer = setTimeout(schedule, RETRY_MS);
    });
  }, wait);
}

let entering = false;

/** True once after a sign-in: the signed-in stack then opens at its start, not at the URL the sign-in screens left. */
export function consumeEntry() {
  const entry = entering;
  entering = false;
  return entry;
}

/** A sign-in finished: keep the tokens (the refresh token in the keychain) and open the session. */
export async function startSession(tokens: TokenResponse) {
  const session = sessionOf(tokens);
  await persist(session, tokens.refreshExpiresIn);
  entering = true;
  apply(session);
}

async function endSession() {
  clearTimeout(timer);
  await persist(null);
  apply(null);
}

// --- renewing ------------------------------------------------------------------------------------------------

let inflight: Promise<string | undefined> | undefined;
let refreshedAt = 0;

/**
 * Renews the session once and answers the new access token. Single flight: a refresh token is single use, and
 * spending a spent one revokes the whole session. A 401 means the session is over and signs out here; any other
 * failure (offline) keeps it for the next try.
 */
export function refreshSession(): Promise<string | undefined> {
  inflight ??= renewOnce().finally(() => {
    inflight = undefined;
  });
  return inflight;
}

async function renewOnce(): Promise<string | undefined> {
  const refreshToken = useAuthStore.getState().session?.refreshToken ?? (await readStored())?.refreshToken;
  if (!refreshToken) return undefined;
  try {
    const tokens = await AuthApi.refresh(refreshToken);
    const next = sessionOf(tokens);
    // the old token is spent now: keep the new one before anything else can fail
    await persist(next, tokens.refreshExpiresIn);
    apply(next);
    refreshedAt = Date.now();
    return next.accessToken;
  } catch (error) {
    if (authProblem(error)?.status === 401) await endSession();
    return undefined;
  }
}

/** A valid access token, renewed first when it ends within the margin; for WebViews and streamed fetches. */
export async function freshAccessToken() {
  const session = useAuthStore.getState().session;
  if (!session) return undefined;
  if (session.accessToken && session.expiresAt - RENEW_AHEAD_S / 2 > now()) return session.accessToken;
  return refreshSession();
}

// --- signing out ---------------------------------------------------------------------------------------------

const signOutListeners = new Set<() => Promise<void> | void>();
/** Lets a feature (push) clean up before the tokens go, without auth importing it. */
export function onBeforeSignOut(listener: () => Promise<void> | void) {
  signOutListeners.add(listener);
  return () => signOutListeners.delete(listener);
}

/** Signs out of this device: cleanups first (they need the token), then the server revokes the session. */
export async function logout() {
  await inflight?.catch(() => undefined);
  const refreshToken = useAuthStore.getState().session?.refreshToken;
  await Promise.allSettled([...signOutListeners].map((l) => l()));
  // best effort and short: an offline sign-out still clears this device
  if (refreshToken) await Promise.race([AuthApi.logout(refreshToken).catch(() => undefined), new Promise((done) => setTimeout(done, LOGOUT_WAIT_MS))]);
  await googleSignOut().catch(() => undefined);
  await endSession();
}

// --- startup -------------------------------------------------------------------------------------------------

function recheck() {
  const session = useAuthStore.getState().session;
  if (session && session.expiresAt - RENEW_AHEAD_S < now()) void refreshSession();
}

/** Restores the stored session and plugs auth into the HTTP client. Call once at startup. */
export async function initSession() {
  configureHttpAuth({
    getAccessToken: () => {
      const session = useAuthStore.getState().session;
      return session?.accessToken && session.expiresAt - USABLE_S > now() ? session.accessToken : undefined;
    },
    // a request refused with an old token while a refresh just finished: that refresh is the answer
    renew: () => (Date.now() - refreshedAt < FRESH_MS ? Promise.resolve(useAuthStore.getState().session?.accessToken) : refreshSession()),
    // a dead session already signed out in refreshSession; an offline one must stay
    onUnauthenticated: () => undefined,
  });
  AppState.addEventListener("change", (state) => state === "active" && recheck());

  await Promise.all(LEGACY_KEYS.map((key) => SecureStore.deleteItemAsync(key).catch(() => undefined)));
  const stored = await readStored();
  if (!stored || stored.refreshExpiresAt < now()) {
    await persist(null);
    useAuthStore.getState().setSession(null);
    return;
  }
  // signed in from the keychain's word: no access token until the renewal below (or the first 401) brings one
  useAuthStore.getState().setSession({ accessToken: "", expiresAt: 0, refreshToken: stored.refreshToken, sessionId: stored.sessionId, user: stored.user });
  await refreshSession();
}
