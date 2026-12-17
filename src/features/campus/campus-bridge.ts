import { env } from "@/shared/config/env";

/** The Campus page served by cinx-web in its embed mode (no web chrome, token from the app). */
export const CAMPUS_URL = `${env.webUrl}/campus?embed=1`;

type TokenParts = { accessToken: string; expiresAt: number };

/** Runs before the page loads: hands the first token to cinx-web's `startHostToken`. */
export function bootScript({ accessToken, expiresAt }: TokenParts) {
  return `window.__CINX_EMBED_TOKEN__ = ${JSON.stringify({ accessToken, expiresAt })}; true;`;
}

/** Runs in the loaded page: delivers a renewed token as the `cinx:token` message the page listens for. */
export function tokenScript({ accessToken, expiresAt }: TokenParts) {
  const data = JSON.stringify({ type: "cinx:token", accessToken, expiresAt });
  return `window.dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(data)} })); true;`;
}

export type PageMessage = "token-request" | "close";

/** Reads a page-to-app message (`cinx:token-request` or `cinx:close`); anything else is undefined. */
export function parsePageMessage(raw: string): PageMessage | undefined {
  try {
    const type = (JSON.parse(raw) as { type?: unknown } | null)?.type;
    if (type === "cinx:token-request") return "token-request";
    if (type === "cinx:close") return "close";
  } catch {
    // not ours
  }
  return undefined;
}

export type Destination =
  | { kind: "stay" }
  | { kind: "app"; path: string; replace: boolean }
  | { kind: "browser"; url: string };

/** Decides where a link tapped inside the Campus page goes: stay in the WebView, an app screen, or the system browser. */
export function destinationOf(url: string): Destination {
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return { kind: "stay" };
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") return { kind: "stay" };
  if (target.origin === new URL(env.webUrl).origin) {
    const { pathname, search } = target;
    if (pathname === "/campus" || pathname.startsWith("/campus/")) return { kind: "stay" };
    if (pathname === "/courses" || pathname.startsWith("/courses/")) return { kind: "app", path: pathname + search, replace: false };
    if (pathname === "/my-learning" || pathname.startsWith("/my-learning/")) return { kind: "app", path: "/learning", replace: true };
  }
  return { kind: "browser", url };
}
