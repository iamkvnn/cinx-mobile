import type { TFunction } from "i18next";
import type { CourseCurriculumResponse, CourseResponse, LessonResponse } from "@/shared/types";
import { lessonMinutes } from "@/shared/lesson-kinds";

export type LessonKind = "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";

export interface CourseLesson {
  id: string;
  title: string;
  kind: LessonKind;
  /** null when neither the video length nor the lesson's own duration is known */
  minutes: number | null;
  preview: boolean;
}

export interface CourseChapter {
  id: string;
  title: string;
  lessons: CourseLesson[];
}

export function chaptersOf(curriculum?: CourseCurriculumResponse | null): CourseChapter[] {
  return (curriculum?.sections ?? []).map((section, c) => ({
    id: section.id ?? String(c),
    title: section.title ?? "",
    lessons: (section.lessons ?? [])
      .filter((lesson): lesson is LessonResponse & { id: string } => Boolean(lesson.id))
      .map((lesson) => ({
        id: lesson.id,
        title: lesson.title ?? "",
        kind: lesson.lessonType ?? "VIDEO",
        minutes: lessonMinutes(lesson),
        preview: Boolean(lesson.isPreview),
      })),
  }));
}

const sumMinutes = (lessons: CourseLesson[]) => lessons.reduce((sum, l) => sum + (l.minutes ?? 0), 0);

/** Minutes for the meta row and the bar: the curriculum's known minutes, else the course's own duration. */
export function courseMinutes(course: CourseResponse, lessons: CourseLesson[]) {
  return sumMinutes(lessons) || course.duration || 0;
}

/** "45 phút" under an hour, else rounded hours ("5 giờ"); empty when the length is unknown. */
export function durationLabel(t: TFunction, minutes: number) {
  if (minutes <= 0) return "";
  return minutes < 60 ? t("course:journey.minutes", { m: minutes }) : t("course:journey.hours", { h: Math.round(minutes / 60) });
}

/** One chapter's lesson kinds and length, e.g. "4 video · 1 quiz · 1 giờ 57 phút". */
export function mixOf(t: TFunction, lessons: CourseLesson[]) {
  const kinds: LessonKind[] = ["VIDEO", "ARTICLE", "QUIZ", "ASSIGNMENT", "LAB"];
  const parts = kinds
    .map((kind) => [kind, lessons.filter((l) => l.kind === kind).length] as const)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => t(`course:journey.mix.${kind}`, { n: count }));
  const minutes = sumMinutes(lessons);
  if (minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    parts.push(h === 0 ? t("course:journey.minutes", { m }) : m === 0 ? t("course:journey.hours", { h }) : t("course:journey.hoursMinutes", { h, m }));
  }
  return parts.join(" · ");
}
