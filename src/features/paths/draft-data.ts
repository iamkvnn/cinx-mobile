import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { curriculumQuery, useCourseInfo, useOwnedCourses, useSessionDraft } from "./data";

export interface DraftStage {
  courseId: string;
  lessons: { lessonId: string }[];
}

/** What a path draft shows: its payload grouped into stages by course, each lesson's length, and which courses are still to buy. */
export function useDraftData(sessionId: string | undefined) {
  const query = useSessionDraft(sessionId);
  const action = query.data ?? null;
  const payload = action?.payload;
  const editable = action?.status === "PENDING";
  const edit = Boolean(payload?.pathId);

  const courseIds = useMemo(
    () => [...new Set((payload?.items ?? []).map((i) => i.courseId))],
    [payload?.items],
  );
  const info = useCourseInfo(courseIds).data;
  const owned = useOwnedCourses().data;
  const curricula = useQueries({
    queries: courseIds.map((id) => curriculumQuery(id)),
  });
  const lessonOf = (courseId: string, lessonId: string) =>
    curricula[courseIds.indexOf(courseId)]?.data?.find(
      (l) => l.lessonId === lessonId,
    );
  const stages = useMemo(() => {
    const list: DraftStage[] = [];
    for (const item of payload?.items ?? []) {
      let stage = list[list.length - 1];
      if (!stage || stage.courseId !== item.courseId) {
        stage = { courseId: item.courseId, lessons: [] };
        list.push(stage);
      }
      stage.lessons.push({ lessonId: item.lessonId });
    }
    return list;
  }, [payload?.items]);
  const ownedIds = useMemo(
    () => new Set((owned ?? []).map((e) => e.course.id)),
    [owned],
  );
  const toBuy = owned ? courseIds.filter((id) => !ownedIds.has(id)).length : 0;
  const minutes = stages.reduce(
    (sum, s) =>
      sum +
      s.lessons.reduce(
        (m, l) => m + (lessonOf(s.courseId, l.lessonId)?.minutes ?? 10),
        0,
      ),
    0,
  );

  return { query, action, payload, editable, edit, stages, info, owned, ownedIds, toBuy, minutes, lessonOf, empty: !payload || payload.items.length === 0 };
}

export type DraftData = ReturnType<typeof useDraftData>;
