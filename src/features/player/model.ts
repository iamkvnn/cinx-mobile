import type { CourseCurriculumResponse, LessonResponse } from "@/shared/types";
import { lessonMinutes } from "@/shared/lesson-kinds";

export type LessonKind = "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";

/** One published lesson, flattened out of the curriculum with its place in it. */
export interface JourneyLesson {
  id: string;
  title: string;
  kind: LessonKind;
  minutes: number | null;
  chapter: number;
  chapterTitle: string;
  /** 1-based position inside its chapter. */
  index: number;
}

export interface JourneyChapter {
  id: string;
  title: string;
  lessons: JourneyLesson[];
}

export function chaptersOf(curriculum?: CourseCurriculumResponse | null): JourneyChapter[] {
  return (curriculum?.sections ?? []).map((section, c) => ({
    id: section.id ?? String(c),
    title: section.title ?? "",
    lessons: (section.lessons ?? [])
      .filter((lesson): lesson is LessonResponse & { id: string } => Boolean(lesson.id))
      .map((lesson, i) => ({
        id: lesson.id,
        title: lesson.title ?? "",
        kind: lesson.lessonType ?? "VIDEO",
        minutes: lessonMinutes(lesson),
        chapter: c + 1,
        chapterTitle: section.title ?? "",
        index: i + 1,
      })),
  }));
}

/** 125 becomes "02:05". */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
