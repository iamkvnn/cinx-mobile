import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VideoTrackingApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import type { VideoQuestionResponse } from "@/shared/types";
import { emitOwlCue } from "@/features/owl";
import { playerKeys, useVideoQuestions } from "./data";
import type { AnswerResult } from "./VideoQuestionSheet";

const WRONG = "VIDEO_QUESTION_ANSWER_INCORRECT";
const NO_QUESTIONS: VideoQuestionResponse[] = [];

/**
 * The questions placed along a video: which one is due at a second, the one on screen, and answering it.
 * `passed` holds the checkpoints the learner has moved beyond, so they are not asked again.
 */
export function useVideoCheckpoints(
  courseId: string,
  lessonId: string,
  onQuestions?: (info: { total: number; nextAt: number | null }) => void,
) {
  const queryClient = useQueryClient();
  const query = useVideoQuestions(courseId, lessonId);
  const questions = query.data?.questions ?? NO_QUESTIONS;
  const answered = useMemo(() => new Set(query.data?.answeredIds), [query.data?.answeredIds]);
  const passed = useRef<Set<string>>(new Set());
  const [active, setActive] = useState<VideoQuestionResponse>();
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    const next = questions.find((q) => q.id && !answered.has(q.id));
    onQuestions?.({ total: questions.length, nextAt: next?.timestampSeconds ?? null });
  }, [questions, answered, onQuestions]);

  /** Checkpoints behind the resume point are not asked again. */
  const skipUpTo = useCallback(
    (start: number) => {
      for (const q of questions) if (q.id && (q.timestampSeconds ?? 0) <= start) passed.current.add(q.id);
    },
    [questions],
  );

  /** The checkpoint reached at this second, if one is; seeking back before a checkpoint arms it again. */
  function dueAt(second: number) {
    for (const q of questions)
      if (q.id && typeof q.timestampSeconds === "number" && second <= q.timestampSeconds - 1) passed.current.delete(q.id);
    return questions.find(
      (q) => q.id && (q.timestampSeconds ?? -1) >= 0 && second >= (q.timestampSeconds ?? 0) && !passed.current.has(q.id) && !answered.has(q.id),
    );
  }

  function show(question: VideoQuestionResponse) {
    setActive(question);
    setSheet(true);
  }

  function dismiss() {
    setActive(undefined);
    setSheet(false);
  }

  async function answer(optionIds: string[]): Promise<AnswerResult> {
    if (!active?.id) return "error";
    const id = active.id;
    try {
      await VideoTrackingApi.submitVideoQuestionAnswer(courseId, lessonId, {
        videoAssessmentId: id,
        userAnswer: `[${[...optionIds].sort().join(", ")}]`,
      });
    } catch (error) {
      if (toApiError(error)?.code !== WRONG) return "error";
      emitOwlCue("cheer", "answer");
      return "wrong";
    }
    queryClient.setQueryData(playerKeys.videoQuestions(courseId, lessonId), (data: typeof query.data) => data && { ...data, answeredIds: [...data.answeredIds, id] });
    passed.current.add(id);
    dismiss();
    emitOwlCue("praise", "answer");
    return "ok";
  }

  return { query, questions, active, sheet, setSheet, skipUpTo, dueAt, show, dismiss, answer };
}
