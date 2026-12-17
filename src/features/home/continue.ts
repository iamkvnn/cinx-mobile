import { percentOf, pickHero, useMyCourses } from "@/features/my-learning/data";
import type { MyCourse } from "@/shared/types/my-learning";

export type ContinueInfo = {
  course: MyCourse;
  /** The lesson in progress; the course title when the API names none. */
  lesson: string;
  pct: number;
};

/** The course the learner is in the middle of ("Học tiếp"); null when nothing is in progress. */
export function useContinue(): ContinueInfo | null {
  const courses = useMyCourses();
  if (!courses.data) return null;
  const pick = pickHero(courses.data);
  if (pick.mode !== "resume" || !pick.course) return null;
  return { course: pick.course, lesson: pick.course.next?.lessonTitle ?? pick.course.title, pct: percentOf(pick.course) };
}
