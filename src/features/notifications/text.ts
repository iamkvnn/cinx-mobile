import type { UserNotificationResponse } from "@/shared/types";

/** The title and message to show: the server's own, tidied of stray whitespace. */
export function getNotificationText(n: Pick<UserNotificationResponse, "title" | "message">) {
  return {
    title: (n.title ?? "").replace(/\s+/g, " ").trim(),
    message: (n.message ?? "").replace(/\s+/g, " ").trim(),
  };
}
