import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { FeaturedPathLesson } from "@/shared/types/featured";
import type { TFunction } from "i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { EnrollmentApi, fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import i18n, { localeOf } from "@/shared/i18n";
import { invalidateRoots, planRoots, rootKeys } from "@/shared/query/keys";
import type { StudyPlan, LearningPathDraftPayload, LearningPathDraftType, LearningPathItemResponse, LearningPathResponse, LessonResponse, PendingAction } from "@/shared/types";

export const pathsKeys = {
  all: rootKeys.learningPaths,
  list: ["learning-paths", "list"] as const,
  one: (id: string) => ["learning-paths", "one", id] as const,
  featured: ["featured-paths"] as const,
};

export const draftKeys = {
  all: ["assistant", "path-drafts"] as const,
  session: (sessionId: string) => ["assistant", "path-drafts", "session", sessionId] as const,
  list: ["assistant", "path-drafts", "list"] as const,
};

export function usePaths() {
  return useQuery({
    queryKey: pathsKeys.list,
    queryFn: async () => (await LearningPathApi.getLearningPaths()).data ?? [],
    staleTime: 15_000,
  });
}

/** One path with its lessons enriched; 404 is null (someone else's id, or deleted). */
export function usePath(id: string | undefined) {
  return useQuery({
    queryKey: pathsKeys.one(id ?? ""),
    queryFn: async () => {
      try {
        return (await LearningPathApi.getLearningPath(id!)).data ?? null;
      } catch (error) {
        if (toApiError(error)?.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(id),
    retry: false,
  });
}

export function useFeaturedPaths() {
  return useQuery({
    queryKey: pathsKeys.featured,
    queryFn: async () => (await FeaturedApi.getFeaturedPaths()).data ?? [],
    staleTime: 5 * 60_000,
  });
}

/** The caller's enrolled courses: what the manual way picks from, and what marks a course as owned. */
export function useOwnedCourses() {
  return useQuery({
    queryKey: ["learning-paths", "owned-courses"],
    queryFn: () => EnrollmentApi.getEnrolledCourses(),
    staleTime: 60_000,
  });
}

/** Everything a path change can show up in: the list, that path, the week, "Học tập của tôi", the drafts, the cart. */
export function invalidatePathChange(queryClient: QueryClient) {
  return invalidateRoots(queryClient, [pathsKeys.all, rootKeys.assistant, ...planRoots, rootKeys.cart]);
}

export function useInvalidatePaths() {
  const queryClient = useQueryClient();
  return () => invalidatePathChange(queryClient);
}

// ----------------------------------------------------------------- drafts (assistant pending actions)

export type DraftAction = PendingAction<LearningPathDraftPayload>;

const PATH_TYPES = new Set<string>(["learning_path.create", "learning_path.replace_items"]);

/** The session's newest path draft, whatever its state (PENDING to edit, EXPIRED to refresh, EXECUTED done). */
export function useSessionDraft(sessionId: string | undefined) {
  return useQuery({
    queryKey: draftKeys.session(sessionId ?? ""),
    queryFn: async ({ signal }) => {
      const { items } = await AssistantApi.pendingActions<LearningPathDraftPayload>({ sessionId: sessionId! }, { signal });
      return items.find((action) => PATH_TYPES.has(action.type)) ?? null;
    },
    enabled: Boolean(sessionId),
    retry: false,
    // a draft the agent is still filling carries its outline: read it again until it is whole
    refetchInterval: (query) => (query.state.data?.status === "PENDING" && query.state.data.payload.outline?.length ? 4000 : false),
  });
}

/** The learner's pending path drafts, newest first. */
export function usePathDrafts() {
  return useQuery({
    queryKey: draftKeys.list,
    queryFn: async ({ signal }) => {
      const { items } = await AssistantApi.pendingActions<LearningPathDraftPayload>({ status: "PENDING" }, { signal });
      return items.filter((a) => PATH_TYPES.has(a.type) && a.sessionId);
    },
    staleTime: 15_000,
  });
}

export function draftTypeOf(payload: LearningPathDraftPayload): LearningPathDraftType {
  return payload.pathId ? "learning_path.replace_items" : "learning_path.create";
}

// ----------------------------------------------------------------- curriculum

export interface CurriculumLesson {
  lessonId: string;
  title: string;
  type: LessonResponse["lessonType"] | null;
  minutes: number;
}

/** Minutes a lesson takes, as the week plan estimates them: unlike `lessonMinutes` in shared/lesson-kinds, never unknown. */
function estimatedMinutes(lesson: Pick<LessonResponse, "lessonType" | "videoDurationSeconds">) {
  if (lesson.lessonType === "VIDEO" && lesson.videoDurationSeconds && lesson.videoDurationSeconds > 0) return Math.max(1, Math.ceil(lesson.videoDurationSeconds / 60));
  if (lesson.lessonType === "ARTICLE") return 8;
  if (lesson.lessonType === "ASSIGNMENT") return 30;
  if (lesson.lessonType === "LAB") return 20;
  return 10;
}

/** One course's readable curriculum, flattened in course order. */
export function curriculumQuery(id: string) {
  return {
    queryKey: ["course", "curriculum", id],
    queryFn: async (): Promise<CurriculumLesson[]> => {
      const sections = (await CourseApi.getReadableCurriculum(id)).data?.sections ?? [];
      return [...sections]
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
        .flatMap((section) => [...(section.lessons ?? [])].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)))
        .filter((lesson) => lesson.id)
        .map((lesson) => ({ lessonId: lesson.id!, title: lesson.title ?? "", type: lesson.lessonType ?? null, minutes: estimatedMinutes(lesson) }));
    },
    staleTime: 10 * 60_000,
  };
}

/** Course titles and covers for a draft's courses, one batched lookup. */
export function useCourseInfo(courseIds: string[]) {
  const ids = [...new Set(courseIds)].sort();
  return useQuery({
    queryKey: ["learning-paths", "course-info", ids.join(",")],
    queryFn: async () => {
      const courses = await fetchCoursesById(ids);
      return new Map([...courses].map(([id, course]) => [id, { title: course.title ?? "", cover: course.images?.[0]?.imageUrl ?? null }]));
    },
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
  });
}

/** Keep the curated order and phases when supplied. Older templates include every lesson. */
export async function lessonsOfCourses(queryClient: QueryClient, courseIds: string[], curated?: FeaturedPathLesson[]) {
  const lists = await Promise.all(courseIds.map((id) => queryClient.fetchQuery(curriculumQuery(id))));
  if (!curated?.length) {
    return courseIds.flatMap((courseId, i) => lists[i].map((l) => ({ courseId, lessonId: l.lessonId })));
  }
  const available = new Map(courseIds.map((id, i) => [id, new Set(lists[i].map((l) => l.lessonId))]));
  return [...curated]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .filter(({ courseId, lessonId }) => available.get(courseId)?.has(lessonId))
    .map(({ courseId, lessonId, phase }) => ({ courseId, lessonId, phase }));
}

// ----------------------------------------------------------------- stages of a path

export interface StageLesson {
  courseId: string;
  lessonId: string;
  title: string;
  type: LearningPathItemResponse["lessonType"];
  minutes: number;
  done: boolean;
}

export interface Stage {
  courseId: string;
  courseTitle: string;
  cover: string | null;
  entitled: boolean;
  lessons: StageLesson[];
}

/** A stage is a run of consecutive lessons of one course, in path order. */
export function stagesOf(items: LearningPathItemResponse[] | undefined, untitled: string): Stage[] {
  const stages: Stage[] = [];
  for (const item of [...(items ?? [])].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))) {
    if (!item.courseId || !item.lessonId) continue;
    let stage = stages[stages.length - 1];
    if (!stage || stage.courseId !== item.courseId) {
      stage = { courseId: item.courseId, courseTitle: item.courseTitle ?? untitled, cover: item.courseThumbnailUrl ?? null, entitled: item.entitled !== false, lessons: [] };
      stages.push(stage);
    }
    stage.lessons.push({
      courseId: item.courseId,
      lessonId: item.lessonId,
      title: item.lessonTitle ?? untitled,
      type: item.lessonType ?? null,
      minutes: item.durationMinutes ?? 10,
      done: Boolean(item.isCompleted),
    });
  }
  return stages;
}

export interface Phase {
  name: string;
  lessons: { lessonId: string; done: boolean }[];
}

/** Runs of consecutive items with the same phase, in path order; null when any item has no phase. */
export function phasesOf(items: LearningPathItemResponse[] | undefined): Phase[] | null {
  const sorted = [...(items ?? [])].filter((i) => i.courseId && i.lessonId).sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  if (!sorted.length || sorted.some((i) => !i.phase)) return null;
  const phases: Phase[] = [];
  for (const item of sorted) {
    let phase = phases[phases.length - 1];
    if (!phase || phase.name !== item.phase) {
      phase = { name: item.phase!, lessons: [] };
      phases.push(phase);
    }
    phase.lessons.push({ lessonId: item.lessonId!, done: Boolean(item.isCompleted) });
  }
  return phases;
}

/** Splits a title so its tail shows in the accent: "Backend Java | trong 4 tháng". */
export function splitTitle(title: string): [string, string] {
  const words = title.trim().split(/\s+/);
  if (words.length < 3) return [title, ""];
  const cut = Math.ceil(words.length / 2);
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

/** The first lesson not done in an owned stage, with its stage number. */
export function nextLesson(stages: Stage[]): { stage: number; lesson: StageLesson; course: string } | null {
  for (let i = 0; i < stages.length; i++) {
    if (!stages[i].entitled) continue;
    const lesson = stages[i].lessons.find((l) => !l.done);
    if (lesson) return { stage: i, lesson, course: stages[i].courseTitle };
  }
  return null;
}

export const minutesOf = (stages: Stage[], onlyLeft = false) =>
  stages.reduce((sum, s) => sum + s.lessons.reduce((m, l) => m + (onlyLeft && l.done ? 0 : l.minutes), 0), 0);

// ----------------------------------------------------------------- dates

const DAY = 86_400_000;

/** Server dates are UTC without an offset. */
export function parseServerDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function shortDate(date: Date | null) {
  return date ? date.toLocaleDateString(localeOf(i18n.language), { day: "2-digit", month: "2-digit" }) : null;
}

/** "Tuần 17/21": the path's week, from its creation to the plan's finish date. */
export function weekOf(path: LearningPathResponse, plan: StudyPlan | null | undefined): { week: number; weeks: number } | null {
  const created = parseServerDate(path.createdAt);
  const finish = plan?.source === "PATH" && plan.finishDate ? new Date(`${plan.finishDate}T00:00:00`) : null;
  if (!created || !finish) return null;
  const weeks = Math.max(1, Math.ceil((finish.getTime() - created.getTime()) / (7 * DAY)));
  const week = Math.min(weeks, Math.max(1, Math.floor((Date.now() - created.getTime()) / (7 * DAY)) + 1));
  return { week, weeks };
}

/** "3 ngày trước", "Hôm qua", "Tuần trước", else the date. */
export function relativeWhen(value: string | null | undefined, t: TFunction) {
  const date = parseServerDate(value);
  if (!date) return "";
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return t("time.justNow");
  if (diff < 3_600_000) return t("time.minutes", { count: Math.round(diff / 60_000) });
  if (diff < DAY) return t("time.hours", { count: Math.round(diff / 3_600_000) });
  if (diff < 2 * DAY) return t("time.yesterday");
  if (diff < 7 * DAY) return t("time.days", { count: Math.floor(diff / DAY) });
  if (diff < 14 * DAY) return t("time.weeks");
  return shortDate(date) ?? "";
}

export type { LearningPathResponse };
