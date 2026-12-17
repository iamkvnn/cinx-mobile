import { useQuery } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { CertificateApi, LearningPathApi, MyCoursesApi, StreakApi } from "@/shared/api/endpoints/learning-api";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { orNullOn404 } from "@/shared/query/course-queries";
import { colors } from "@/shared/ui/theme";
import type { LearningPathResponse, StudyPlan } from "@/shared/types";
import type { MyCourse } from "@/shared/types/my-learning";

/** Same keys as cinx-web, so a screen that reads one of them refreshes the others. */
export const myLearningKeys = {
  courses: ["my-learning", "courses"] as const,
  summary: ["my-learning", "activity-summary"] as const,
  plan: ["my-learning", "study-plan"] as const,
  path: ["learning-paths", "active"] as const,
  streak: ["learning", "streak"] as const,
};

export function useMyCourses() {
  return useQuery({
    queryKey: myLearningKeys.courses,
    queryFn: async ({ signal }) => (await MyCoursesApi.list({ signal })).data ?? [],
    staleTime: 30_000,
  });
}

export function useActivitySummary() {
  return useQuery({
    queryKey: myLearningKeys.summary,
    queryFn: async ({ signal }) => (await StudyPlanApi.activitySummary({ signal })).data ?? null,
    retry: false,
    staleTime: 60_000,
  });
}

export function useWeekPlan() {
  return useQuery({
    queryKey: myLearningKeys.plan,
    queryFn: ({ signal }) => orNullOn404(() => StudyPlanApi.get(undefined, { signal })),
    retry: false,
  });
}

export function useActivePath() {
  return useQuery({
    queryKey: myLearningKeys.path,
    queryFn: () => orNullOn404(() => LearningPathApi.getActiveLearningPath()),
    retry: false,
  });
}

export function useStreak() {
  return useQuery({
    queryKey: myLearningKeys.streak,
    queryFn: async () => (await StreakApi.getMyStreak()).data ?? null,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/** Re-apply for a refused certificate; the caller refreshes `myLearningKeys.courses` afterwards. */
export async function reapplyCertificate(courseId: string) {
  await CertificateApi.applyForCertificate(courseId);
}

// ------------------------------------------------------------------ derivations

export type CourseState = "doing" | "new" | "done";

export function stateOf(course: MyCourse): CourseState {
  if (course.completed) return "done";
  return course.completedItems === 0 && !course.lastActivityAt ? "new" : "doing";
}

export function percentOf(course: MyCourse) {
  if (course.completed) return 100;
  return course.totalItems > 0 ? Math.min(100, Math.round((course.completedItems / course.totalItems) * 100)) : 0;
}

export type HeroPick = { course: MyCourse; mode: "resume" | "start" } | { course?: undefined; mode: "allDone" };

/** The latest course in progress, else the newest not started, else "all done". */
export function pickHero(courses: MyCourse[]): HeroPick {
  const doing = courses.find((c) => stateOf(c) === "doing");
  if (doing) return { course: doing, mode: "resume" };
  const fresh = [...courses].filter((c) => stateOf(c) === "new").sort((a, b) => (b.grantedAt ?? "").localeCompare(a.grantedAt ?? ""))[0];
  if (fresh) return { course: fresh, mode: "start" };
  return { mode: "allDone" };
}

/** The unfinished course with a certificate that is closest to qualifying. */
export function nextCertificate(courses: MyCourse[]) {
  return courses
    .filter((c) => c.hasCertificate && !c.completed && !c.certificate)
    .sort((a, b) => percentOf(b) - percentOf(a))[0];
}

/** A short, stable code shown on the certificate; derived from the request id. */
export function verificationCode(requestId: string) {
  return `CX-${requestId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Calendar days between an ISO timestamp and now, in the device's zone. */
export function daysAgo(iso: string, now = new Date()) {
  return Math.max(0, Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000));
}

export function dayMonth(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function fullDate(iso: string) {
  return `${dayMonth(iso)}/${new Date(iso).getFullYear()}`;
}

export function round1(value: number) {
  return Math.round(value * 10) / 10;
}

export function mmss(seconds: number) {
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

/** Local today as an ISO date, to match the activity summary's days. */
export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Minutes the plan gives this week: its free days that are not days off. */
export function weekGoal(plan: StudyPlan | null | undefined) {
  return plan ? plan.week.days.reduce((sum, d) => sum + (d.free && !d.dayOff ? d.capacityMinutes ?? 0 : 0), 0) : null;
}

/** "2h30" or "45'". */
export function clock(minutes: number) {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m}'`;
}

export interface PathStop {
  courseId: string;
  title: string;
  done: number;
  total: number;
  state: "done" | "current" | "next";
  phase: string | null;
}

/** The path's courses in order, each with its lessons done; a course the learner holds knows its own progress best. */
export function pathStops(path: LearningPathResponse | null | undefined, courses: MyCourse[], plan: StudyPlan | null | undefined): PathStop[] {
  if (!path?.items?.length) return [];
  const mine = new Map(courses.map((c) => [c.courseId, c]));
  const planned = new Map((plan?.courses ?? []).map((c) => [c.courseId, c]));
  const stops = new Map<string, PathStop>();
  for (const item of [...path.items].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))) {
    if (!item.courseId) continue;
    const stop = stops.get(item.courseId) ?? {
      courseId: item.courseId,
      title: item.courseTitle ?? mine.get(item.courseId)?.title ?? planned.get(item.courseId)?.title ?? "",
      done: 0,
      total: 0,
      state: "next" as const,
      phase: item.phase ?? null,
    };
    stop.total += 1;
    if (item.isCompleted) stop.done += 1;
    stops.set(item.courseId, stop);
  }
  const list = [...stops.values()];
  for (const stop of list) {
    const course = mine.get(stop.courseId);
    if (course) { stop.done = course.completedItems; stop.total = course.totalItems; }
  }
  let current = false;
  for (const stop of list) {
    if (stop.total > 0 && stop.done >= stop.total) stop.state = "done";
    else if (!current) { stop.state = "current"; current = true; }
  }
  return list;
}

export type LibrarySort = "recent" | "granted" | "title";

export function sortCourses(courses: MyCourse[], sort: LibrarySort, locale: string) {
  const list = [...courses];
  if (sort === "title") return list.sort((a, b) => a.title.localeCompare(b.title, locale));
  if (sort === "granted") return list.sort((a, b) => (b.grantedAt ?? "").localeCompare(a.grantedAt ?? ""));
  return list;
}

export function matches(course: MyCourse, query: string) {
  const q = query.trim().toLocaleLowerCase();
  return !q || course.title.toLocaleLowerCase().includes(q);
}

/** Topic colour: a fixed palette picked by category id, so a category keeps its colour everywhere. */
const TINTS = [colors.brand, "#0284c7", "#0d9488", colors.warn, "#be185d", colors.ai];
export function tintOf(course: MyCourse) {
  const key = course.category?.id ?? course.courseId;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return TINTS[hash % TINTS.length];
}

/** "Chặng N · path" for courses of the learner's active path, by the path's course order. */
export function pathSteps(path: { title?: string; items?: { courseId?: string; orderIndex?: number }[] } | null | undefined) {
  const steps = new Map<string, { step: number; title: string }>();
  if (!path?.title || !path.items) return steps;
  for (const item of [...path.items].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))) {
    if (item.courseId && !steps.has(item.courseId)) steps.set(item.courseId, { step: steps.size + 1, title: path.title });
  }
  return steps;
}

/** The finish date of a completed course: its certificate approval, else the last activity. */
export function finishedOn(course: MyCourse) {
  const iso = course.certificate?.approvedAt ?? course.lastActivityAt ?? course.grantedAt;
  return iso ? dayMonth(iso) : "";
}

/** "Hôm nay" · "Hôm qua" · "3 ngày trước" · "2 tuần trước" · "4 tháng trước". */
export function whenLabel(iso: string, t: TFunction<"myLearning">) {
  const n = daysAgo(iso);
  if (n === 0) return t("when.today");
  if (n === 1) return t("when.yesterday");
  if (n < 14) return t("when.days", { n });
  if (n < 60) return t("when.weeks", { n: Math.floor(n / 7) });
  return t("when.months", { n: Math.floor(n / 30) });
}
