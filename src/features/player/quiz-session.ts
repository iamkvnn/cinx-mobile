import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { QuizSessionApi } from "@/shared/api/endpoints/learning-api";
import { getErrorMessage } from "@/shared/api/errors";
import { localeOf } from "@/shared/i18n";
import type { QuizLessonResponse } from "@/shared/types/course";
import type { QuizSessionQuestionResponse, QuizSessionResponse } from "@/shared/types/learning";
import { emitOwlCue } from "@/features/owl";
import { listQuizSessions, playerKeys, useQuizSessions } from "./data";
import {
  decodeAnswer,
  encodeAnswer,
  isAnswered,
  PASS_SCORE,
  questionKey,
  SUBMITTED,
  utcMillis,
  type QuizAnswer,
} from "./quiz-answers";

export type QuizStep = "intro" | "run" | "result" | "review";

const NO_SESSIONS: QuizSessionResponse[] = [];

const listQuestions = (sessionId: string) =>
  QuizSessionApi.getQuizSessionQuestions(sessionId, {
    page: 1,
    size: 100,
  }).then((r) => r.data ?? []);

interface Options {
  courseId: string;
  lessonId: string;
  quiz: QuizLessonResponse | null;
  /** After a submit: progress and locks change (a submitted quiz counts as done). */
  onSubmitted: () => void;
}

/** A quiz lesson's attempts and the running attempt: loading, resuming, answering, the countdown, submit and review (logic ported from cinx-web). */
export function useQuizSession({ courseId, lessonId, quiz, onSubmitted }: Options) {
  const { t, i18n } = useTranslation("player");
  const [view, setView] = useState<QuizStep>("intro");
  const queryClient = useQueryClient();
  const sessionsQuery = useQuizSessions(lessonId);
  const sessions = sessionsQuery.data ?? NO_SESSIONS;
  const loading = sessionsQuery.isPending;
  const resumed = useRef(false);
  const [session, setSession] = useState<QuizSessionResponse>();
  const [questions, setQuestions] = useState<QuizSessionQuestionResponse[]>([]);
  const [answers, setAnswers] = useState<Record<string, QuizAnswer>>({});
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [review, setReview] = useState<{
    session: QuizSessionResponse;
    questions: QuizSessionQuestionResponse[];
  }>();
  const submitRef = useRef<() => void>(() => undefined);

  const submitted = sessions.filter(
    (s) => s.status && SUBMITTED.includes(s.status),
  );
  const maxAttempt = quiz?.maxAttempt ?? 0;
  const attemptsLeft =
    maxAttempt > 0 ? Math.max(0, maxAttempt - submitted.length) : null;
  const canStart = attemptsLeft === null || attemptsLeft > 0;
  const count = quiz?.numberOfQuestionPerQuizSession || questions.length;
  const date = (iso?: string) =>
    iso
      ? new Date(utcMillis(iso)).toLocaleDateString(
          localeOf(i18n.language),
        )
      : "";
  const fail = useCallback(
    (error: unknown) => setMessage(getErrorMessage(error, t("quiz.failed"))),
    [t],
  );

  const open = useCallback(
    async (next: QuizSessionResponse) => {
      if (!next.id) return false;
      try {
        const list = await listQuestions(next.id);
        setSession(next);
        setQuestions(list);
        setAnswers(
          Object.fromEntries(
            list.map((q) => [questionKey(q), decodeAnswer(q, q.userAnswer)]),
          ),
        );
        setAt(0);
        setFlags(new Set());
        setView("run");
        return true;
      } catch (error) {
        fail(error);
        return false;
      }
    },
    [fail],
  );

  // resume an attempt still running, once, from the list as the server has it now
  const attempts = sessionsQuery.data;
  const fresh = sessionsQuery.isFetchedAfterMount;
  useEffect(() => {
    if (!attempts || !fresh || resumed.current) return;
    resumed.current = true;
    const running = attempts.find(
      (s) =>
        s.status === "IN_PROGRESS" &&
        (!quiz?.duration || !s.endTime || utcMillis(s.endTime) > Date.now()),
    );
    if (!running) return;
    void (async () => {
      if (await open(running)) setMessage(t("quiz.resumed"));
    })();
  }, [attempts, fresh, quiz?.duration, open, t]);

  async function start() {
    setBusy(true);
    setMessage(undefined);
    try {
      const created = (
        await QuizSessionApi.createQuizSession(courseId, lessonId)
      ).data;
      if (created?.id) await open(created);
    } catch (error) {
      // an attempt already running: open it
      const again = await listQuizSessions(lessonId).catch(() => []);
      const running = again.find((s) => s.status === "IN_PROGRESS");
      if (!running || !(await open(running))) fail(error);
    }
    setBusy(false);
  }

  function toggleFlag(key: string) {
    setFlags((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function setAnswer(q: QuizSessionQuestionResponse, value: QuizAnswer) {
    const key = questionKey(q);
    setAnswers((current) => ({ ...current, [key]: value }));
    if (session?.id)
      void QuizSessionApi.chooseQuizSessionQuestion(session.id, {
        questionId: key,
        userAnswer: encodeAnswer(q, value),
      }).catch(() => undefined);
  }

  const submit = useCallback(async () => {
    if (!session?.id || busy) return;
    setBusy(true);
    try {
      const done = (
        await QuizSessionApi.submitQuizSession(session.id, {
          answers: questions
            .map((q) => ({ key: questionKey(q), q }))
            .filter(({ key }) => isAnswered(answers[key]))
            .map(({ key, q }) => ({
              questionId: key,
              userAnswer: encodeAnswer(q, answers[key]),
            })),
        })
      ).data;
      if (done) {
        setSession(done);
        queryClient.setQueryData<QuizSessionResponse[]>(
          playerKeys.quizSessions(lessonId),
          (current = []) => [done, ...current.filter((s) => s.id !== done.id)],
        );
      }
      setView("result");
      const score = done?.quizSessionSubmission?.score;
      if (done?.status !== "PENDING_GRADE") emitOwlCue(typeof score === "number" && score >= PASS_SCORE ? "praise" : "cheer", "quiz");
      onSubmitted();
    } catch (error) {
      fail(error);
    }
    setBusy(false);
  }, [session, busy, questions, answers, onSubmitted, fail, queryClient, lessonId]);

  useEffect(() => {
    submitRef.current = () => void submit();
  }, [submit]);

  // countdown; at zero the attempt submits itself
  useEffect(() => {
    if (view !== "run" || !quiz?.duration || !session?.startTime) return;
    const deadline = session.endTime
      ? utcMillis(session.endTime)
      : utcMillis(session.startTime) + quiz.duration * 60_000;
    const tick = () => {
      const s = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0) submitRef.current();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [view, quiz?.duration, session?.startTime, session?.endTime]);

  async function openReview(target: QuizSessionResponse) {
    if (!target.id) return;
    try {
      setReview({ session: target, questions: await listQuestions(target.id) });
      setView("review");
    } catch (error) {
      fail(error);
    }
  }

  /** Leaves the review for the result of the attempt just done, or the start card. */
  function closeReview() {
    setView(session?.status && SUBMITTED.includes(session.status) ? "result" : "intro");
  }

  return {
    view,
    session,
    questions,
    answers,
    flags,
    at,
    left,
    busy,
    message,
    review,
    sessionsQuery,
    loading,
    submitted,
    maxAttempt,
    attemptsLeft,
    canStart,
    count,
    date,
    start,
    setAnswer,
    setAt,
    toggleFlag,
    submit,
    openReview,
    closeReview,
  };
}

export type QuizSession = ReturnType<typeof useQuizSession>;
