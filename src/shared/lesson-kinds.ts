import { CirclePlay, CodeXml, FileText, ListChecks, SquareCode, type LucideIcon } from "lucide-react-native";
import type { LessonResponse } from "@/shared/types";

export type LessonKind = "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";

/** The icon of each lesson kind, the same on every screen and the same as cinx-web. */
export const LESSON_KIND_ICON: Record<LessonKind, LucideIcon> = {
  VIDEO: CirclePlay,
  ARTICLE: FileText,
  QUIZ: ListChecks,
  ASSIGNMENT: CodeXml,
  LAB: SquareCode,
};

/** Video lessons: the real length. Otherwise `duration`, read as minutes (as cinx-web does). Null when unknown. */
export function lessonMinutes(lesson: Pick<LessonResponse, "videoDurationSeconds" | "duration">): number | null {
  if (lesson.videoDurationSeconds && lesson.videoDurationSeconds > 0) return Math.max(1, Math.ceil(lesson.videoDurationSeconds / 60));
  if (lesson.duration && lesson.duration > 0) return Math.round(lesson.duration);
  return null;
}
