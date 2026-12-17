import { create } from "zustand";
import { decodeAccessToken, rolesOf, userIdOf, type AccessClaims, type Role } from "./claims";

type Status = "loading" | "authenticated" | "anonymous";

/** The signed-in user a sign-in answer carries; the claims come from the token itself. */
export type SessionUser = { id: string; email: string; name: string; roles: string[] };

export type Session = {
  /** Empty after a restart that could not reach the server: the first request renews it. */
  accessToken: string;
  /** Epoch seconds; 0 when there is no access token. */
  expiresAt: number;
  refreshToken: string;
  sessionId: string;
  user: SessionUser;
};

type AuthState = {
  status: Status;
  session: Session | null;
  claims: AccessClaims | undefined;
  setSession: (session: Session | null) => void;
};

export const useAuthStore = create<AuthState>()((set) => ({
  status: "loading",
  session: null,
  claims: undefined,
  setSession: (session) =>
    set({
      session,
      claims: session ? decodeAccessToken(session.accessToken) : undefined,
      status: session ? "authenticated" : "anonymous",
    }),
}));

export const selectRoles = (s: AuthState): Role[] => rolesOf(s.claims);
export const selectUserId = (s: AuthState) => userIdOf(s.claims);
/** The learner assistant needs this entitlement (cinx-authorization.yaml); without it no CozX entry is drawn. */
export const selectCanUseAssistant = (s: AuthState) =>
  s.claims?.entitlements?.includes("assistant.agent.use.learner") ?? false;
