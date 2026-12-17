import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import { AppState } from "react-native";
import { useLessonCelebration } from "@/features/gamification";
import { LearningActivityApi, LearningProgressApi } from "@/shared/api/endpoints/learning-api";
import { lastActivityQuery } from "@/shared/query/course-queries";
import { outlineOf, playerKeys, useLessonContent, usePlayerCourse } from "./data";

/** The activity heartbeat: ten seconds of study per tick, only while the app is in the foreground. */
function useActivityHeartbeat(courseId: string, lessonId: string | undefined) {
  useEffect(() => {
    if (!lessonId) return;
    const id = setInterval(() => {
      if (AppState.currentState === "active") void LearningActivityApi.recordActivity({ courseId, itemId: lessonId, activeSeconds: 10 }).catch(() => undefined);
    }, 10_000);
    return () => clearInterval(id);
  }, [courseId, lessonId]);
}

/**
 * The player's data and actions: the course frame, the lesson on screen (?lessonId, else the resume point, else the first
 * unfinished, else the first) with its neighbours and content, and what a finished lesson refreshes.
 */
export function usePlayerLesson(courseId: string, lessonParam: string | undefined, timeParam: string | undefined) {
  const queryClient = useQueryClient();
  const { course, curriculum, progress, locks } = usePlayerCourse(courseId);
  const outline = useMemo(() => outlineOf(curriculum.data, progress.data?.items, locks.data), [curriculum.data, progress.data, locks.data]);
  const resume = useQuery({ ...lastActivityQuery(courseId), enabled: !lessonParam && course.isSuccess });

  const byId = useMemo(() => new Map(outline.lessons.map((l) => [l.id, l])), [outline.lessons]);
  const fallbackId = (resume.data?.lessonId && byId.has(resume.data.lessonId) ? resume.data.lessonId : undefined)
    ?? outline.lessons.find((l) => !outline.completed.has(l.id))?.id ?? outline.lessons[0]?.id;
  const currentId = lessonParam && byId.has(lessonParam) ? lessonParam : fallbackId;
  const startParam = Number(timeParam ?? NaN);
  const startAt = lessonParam && lessonParam === currentId && Number.isFinite(startParam) && startParam >= 0 ? Math.floor(startParam) : null;
  const lesson = currentId ? byId.get(currentId) : undefined;
  const index = lesson ? outline.lessons.findIndex((l) => l.id === lesson.id) : -1;
  const prev = index > 0 ? outline.lessons[index - 1] : undefined;
  const next = index >= 0 ? outline.lessons[index + 1] : undefined;
  const content = useLessonContent(courseId, lesson);
  useActivityHeartbeat(courseId, lesson?.id);

  const refreshProgress = useCallback(
    () => Promise.all([
      queryClient.invalidateQueries({ queryKey: playerKeys.progress(courseId) }),
      queryClient.invalidateQueries({ queryKey: playerKeys.locks(courseId) }),
    ]),
    [queryClient, courseId],
  );
  const refreshLesson = useCallback(
    (lessonId: string) => queryClient.invalidateQueries({ queryKey: playerKeys.lesson(courseId, lessonId) }),
    [queryClient, courseId],
  );
  const onNearlyDone = useCallback(() => { setTimeout(() => void refreshProgress(), 1500); }, [refreshProgress]);
  const celebrate = useLessonCelebration();
  const markRead = useMutation({
    mutationFn: (id: string) => LearningProgressApi.markItemAsComplete(id),
    onSuccess: async () => {
      await refreshProgress();
      void celebrate();
    },
  });

  return { course, curriculum, progress, outline, byId, currentId, startAt, lesson, prev, next, content, refreshProgress, refreshLesson, onNearlyDone, markRead };
}
