import type { UserNotificationResponse } from "@/shared/types";

export type NoteLike = Pick<UserNotificationResponse, "type" | "referenceId" | "actionUrl" | "metadata">;

function parseMetadata(metadata: unknown): Record<string, unknown> {
  if (!metadata) return {};
  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return metadata as Record<string, unknown>;
}

/** A web route the services send (`/learning/{id}?lessonId=`, `/orders/{id}`) turned into an app route; null when the app has none. */
export function appRouteFromWebPath(path: string | undefined): string | null {
  if (!path?.startsWith("/")) return null;
  const [pathname, query] = path.split("?");
  const suffix = query ? `?${query}` : "";
  let match = /^\/(?:learning|learn)\/([^/]+)/.exec(pathname);
  if (match) return `/learn/${match[1]}${suffix}`;
  match = /^\/courses\/([^/]+)\/watch/.exec(pathname);
  if (match) return `/learn/${match[1]}`;
  match = /^\/courses\/([^/]+)/.exec(pathname);
  if (match) return `/courses/${match[1]}`;
  match = /^\/orders\/([^/]+)/.exec(pathname);
  if (match) return `/orders/${match[1]}`;
  if (pathname.startsWith("/week")) return "/week";
  if (pathname.startsWith("/my-learning")) return pathname.includes("certificates") || query?.includes("certificates") ? "/certificates" : "/learning";
  if (pathname.startsWith("/review")) return "/review";
  if (pathname.startsWith("/campus")) return "/campus";
  if (pathname.startsWith("/user-profile")) return "/profile";
  return null;
}

/** Where a notification leads in the app, mapped from the web's `mapNotificationUrl`; null for kinds the app does not open (instructor and admin). */
export function notificationRoute(n: NoteLike): string | null {
  const metadata = parseMetadata(n.metadata);
  const referenceId = n.referenceId || "";
  const courseId = String(referenceId || metadata.courseId || "");
  switch (n.type ?? "") {
    case "COURSE_PUBLISHED":
    case "COURSE_CONTENT_PUBLISHED":
    case "COURSE_COMPLETED":
      return courseId ? `/courses/${courseId}` : null;
    case "CERTIFICATE_APPROVED":
      return "/certificates";
    case "DAILY_LEARNING_REMINDER":
      return "/learning";
    case "STUDY_REMINDER":
      return appRouteFromWebPath(n.actionUrl) ?? "/week";
    case "PAYMENT_SUCCEEDED":
    case "ORDER_CREATED":
    case "ORDER_CANCELLED":
      return referenceId ? `/orders/${referenceId}` : "/profile";
    case "CAMPUS_EVENT_SCHEDULED":
    case "CAMPUS_EVENT_REMINDER":
    case "CAMPUS_EVENT_CANCELLED":
      return "/campus";
    case "FRIEND_REQUEST":
    case "FRIEND_ACCEPTED":
      return "/profile";
    case "COURSE_ANSWER_CREATED":
      return metadata.courseId ? `/learn/${String(metadata.courseId)}` : null;
    default:
      return appRouteFromWebPath(n.actionUrl);
  }
}
