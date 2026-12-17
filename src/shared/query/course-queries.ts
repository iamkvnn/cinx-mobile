import { queryOptions } from "@tanstack/react-query";
import { LearningProgressApi } from "@/shared/api/endpoints/learning-api";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { toApiError } from "@/shared/api/errors";
import type { CourseProgressResponse, LearningItemProgressResponse } from "@/shared/types";
import { courseKeys, learningKeys } from "./keys";

/** 404 is an answer here (no progress yet, no plan), not an error. */
export async function orNullOn404<T>(load: () => Promise<{ data?: T }>) {
  try {
    return (await load()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

export interface CourseProgress {
  summary: CourseProgressResponse | null;
  items: Map<string, LearningItemProgressResponse>;
}

/** My progress in a course: the summary and the per-item rows by item id. One entry for the course page and the player. */
export const courseProgressQuery = (courseId: string) =>
  queryOptions({
    queryKey: courseKeys.progress(courseId),
    queryFn: async (): Promise<CourseProgress> => {
      const [summary, items] = await Promise.all([
        orNullOn404(() => LearningProgressApi.getMyCourseProgress(courseId)),
        LearningProgressApi.getLearningItemProgressByCourseId(courseId).then((r) => r.data ?? []).catch(() => [] as LearningItemProgressResponse[]),
      ]);
      return { summary, items: new Map(items.filter((i) => i.itemId).map((i) => [i.itemId!, i])) };
    },
  });

/** The ids of the lessons completed, from the progress entry's items. */
export const completedIdsOf = (items: CourseProgress["items"]) =>
  new Set([...items.values()].filter((i) => i.isCompleted && i.itemId).map((i) => i.itemId!));

/** The lesson I was last in for the course, for "continue". */
export const lastActivityQuery = (courseId: string) =>
  queryOptions({
    queryKey: learningKeys.lastActivity(courseId),
    queryFn: ({ signal }) => orNullOn404(() => StudyPlanApi.lastActivity(courseId, { signal })),
    retry: false,
  });
