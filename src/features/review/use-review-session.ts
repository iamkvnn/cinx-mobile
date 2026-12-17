import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { STREAK_KEY } from "@/features/gamification/streak";
import { ReviewApi } from "@/shared/api/endpoints/review-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type { ReviewAnswer, ReviewItem } from "@/shared/types/review";
import { defaultAnswer, encodeAnswer, isAnswered, type ReviewAnswerValue } from "./answers";
import { REVIEW_TODAY_KEY } from "./review-data";

/** One answered question of the visit: where it was, where it went. */
export type ReviewOutcome = { item: ReviewItem; answer: ReviewAnswer };

const secondsSince = (start: number) => Math.round((Date.now() - start) / 1000);

/**
 * One visit of today's queue, with the web page's rules: one question at a time, an idempotency key per question
 * kept across retries, the seconds spent sent along, and the queue refetched only once the visit ends.
 */
export function useReviewSession(items: ReviewItem[]) {
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<ReviewAnswerValue>(() => defaultAnswer(items[0]));
  const [outcomes, setOutcomes] = useState<ReviewOutcome[]>([]);
  const [done, setDone] = useState(false);
  const shownAt = useRef(0);
  const key = useRef(newIdempotencyKey());
  useEffect(() => {
    shownAt.current = Date.now();
  }, [index]);

  const item = items[index];
  const result = outcomes[index]?.answer ?? null;

  const check = useMutation({
    mutationFn: async () => {
      const response = await ReviewApi.answer(
        item.reviewItemId,
        { userAnswer: encodeAnswer(item, answer), elapsedSeconds: secondsSince(shownAt.current) },
        key.current,
      );
      if (!response.data) throw new Error("The review answer came back empty");
      return response.data;
    },
    onSuccess: (data) => setOutcomes((list) => [...list, { item, answer: data }]),
  });

  function submit() {
    if (result || check.isPending || !isAnswered(answer)) return;
    check.mutate();
  }

  function next() {
    if (!result) return;
    if (index + 1 >= items.length) {
      setDone(true);
      void queryClient.invalidateQueries({ queryKey: REVIEW_TODAY_KEY });
      void queryClient.invalidateQueries({ queryKey: STREAK_KEY });
      return;
    }
    setIndex(index + 1);
    setAnswer(defaultAnswer(items[index + 1]));
    check.reset();
    key.current = newIdempotencyKey();
  }

  return { index, item, answer, setAnswer, result, outcomes, done, check, submit, next, answered: isAnswered(answer) };
}

export type ReviewSession = ReturnType<typeof useReviewSession>;
