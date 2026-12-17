import { Award, Bell, BookOpen, CalendarClock, Clock, MessageSquareReply, Receipt, UserPlus } from "lucide-react-native";
import { colors, type LucideIcon } from "@/shared/ui";
import type { UserNotificationResponse } from "@/shared/types";
import { serverTime } from "./time";

export type NoteKind = "study" | "qna" | "campus" | "friends" | "certificate" | "order" | "course" | "other";

const KIND_OF: Record<string, NoteKind> = {
  STUDY_REMINDER: "study",
  DAILY_LEARNING_REMINDER: "study",
  COURSE_ANSWER_CREATED: "qna",
  COURSE_QUESTION_CREATED: "qna",
  CAMPUS_EVENT_SCHEDULED: "campus",
  CAMPUS_EVENT_REMINDER: "campus",
  CAMPUS_EVENT_CANCELLED: "campus",
  FRIEND_REQUEST: "friends",
  FRIEND_ACCEPTED: "friends",
  CERTIFICATE_APPROVED: "certificate",
  CERTIFICATE_REQUESTED: "certificate",
  PAYMENT_SUCCEEDED: "order",
  ORDER_CREATED: "order",
  ORDER_CANCELLED: "order",
  COURSE_PUBLISHED: "course",
  COURSE_CONTENT_PUBLISHED: "course",
  COURSE_COMPLETED: "course",
};

export const KIND_ORDER: NoteKind[] = ["study", "qna", "campus", "friends", "certificate", "order", "course", "other"];

/** Icon, tile class and icon colour per kind: one hue per meaning (cinx-web KIND_LOOK). */
export const KIND_LOOK: Record<NoteKind, { icon: LucideIcon; tile: string; color: string }> = {
  study: { icon: Clock, tile: "bg-brand-subtle", color: colors.brand },
  qna: { icon: MessageSquareReply, tile: "bg-pop-subtle", color: colors.onPop },
  campus: { icon: CalendarClock, tile: "bg-brand-subtle", color: colors.brand },
  friends: { icon: UserPlus, tile: "bg-pop-subtle", color: colors.onPop },
  certificate: { icon: Award, tile: "bg-warn-subtle", color: colors.warn },
  order: { icon: Receipt, tile: "bg-ok-subtle", color: colors.okStrong },
  course: { icon: BookOpen, tile: "bg-soft", color: colors.fg },
  other: { icon: Bell, tile: "bg-soft", color: colors.fgMuted },
};

export const kindOf = (n: UserNotificationResponse): NoteKind => KIND_OF[n.type ?? ""] ?? "other";

export type DayGroup = "today" | "yesterday" | "week" | "earlier";

/** Today, yesterday, the last seven days, or before, by the reader's calendar day. */
export function dayGroupOf(sentAt: string | undefined, now: Date): DayGroup {
  const sent = serverTime(sentAt);
  if (Number.isNaN(sent)) return "earlier";
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (sent >= start) return "today";
  if (sent >= start - 86_400_000) return "yesterday";
  if (sent >= start - 6 * 86_400_000) return "week";
  return "earlier";
}
