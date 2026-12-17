import { ArrowRight, CircleCheck, CircleX, Clock, Eye, RefreshCw, RotateCcw } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button, Card, Text } from "@/shared/ui";
import { clock } from "./model";
import { PASS_SCORE, utcMillis } from "./quiz-answers";
import { Fact } from "./QuizIntro";
import type { QuizSession } from "./quiz-session";

interface Props {
  state: QuizSession;
  title: string;
  onNext?: () => void;
  nextTitle?: string;
}

/** The score of the attempt just submitted, its facts, and what to do next: review, retry, the next lesson. */
export function QuizResult({ state, title, onNext, nextTitle }: Props) {
  const { t } = useTranslation("player");
  const { session, questions, count, maxAttempt, submitted, busy, message, openReview, start } = state;
  if (!session) return null;
  const result = session.quizSessionSubmission;
  const score = result?.score;
  const pending = session.status === "PENDING_GRADE";
  const passed = typeof score === "number" && score >= PASS_SCORE;
  const correct = result?.totalCorrectAnswers ?? 0;
  const total = questions.length || count;
  const wrong = Math.max(0, total - correct);
  const leftAfter =
    maxAttempt > 0 ? Math.max(0, maxAttempt - submitted.length) : null;
  const headline = pending
    ? t("quiz.resultPending")
    : passed
      ? t("quiz.resultPassed", { title })
      : leftAfter === null
        ? t("quiz.resultFailedUnlimited")
        : leftAfter > 0
          ? t("quiz.resultFailed", { n: leftAfter })
          : t("quiz.resultFailedNoLeft");
  return (
    <Card className="items-center gap-3 p-5">
      <View
        className={`size-24 items-center justify-center rounded-full ${passed ? "bg-pop" : pending ? "bg-warn-subtle" : "bg-bad-subtle"}`}
      >
        <Text
          className={`font-sans-extrabold text-3xl ${passed ? "text-on-pop" : pending ? "text-warn-strong" : "text-bad"}`}
        >
          {typeof score === "number" ? score.toFixed(score % 1 ? 1 : 0) : "-"}
        </Text>
        <Text className="font-sans text-xs text-fg-muted">/10</Text>
      </View>
      <Text className="text-center font-sans-extrabold text-xl">
        {headline}
      </Text>
      {!pending ? (
        <Text className="font-sans text-center text-sm text-fg-muted">
          {t("quiz.resultText", { c: correct, n: total })}
        </Text>
      ) : null}
      <View className="w-full flex-row flex-wrap justify-center gap-x-4 gap-y-2 py-1">
        <Fact
          icon={CircleCheck}
          value={String(correct)}
          label={t("quiz.right")}
        />
        <Fact icon={CircleX} value={String(wrong)} label={t("quiz.wrong")} />
        <Fact
          icon={Clock}
          value={
            session.startTime && result?.submissionTime
              ? clock(
                  (utcMillis(result.submissionTime) -
                    utcMillis(session.startTime)) /
                    1000,
                )
              : "-"
          }
          label={t("quiz.time")}
        />
        <Fact
          icon={RotateCcw}
          value={leftAfter === null ? t("quiz.unlimited") : String(leftAfter)}
          label={t("quiz.attemptsLeft")}
        />
      </View>
      <View className="w-full gap-2">
        {session.isReviewAllowed ? (
          <Button
            variant="secondary"
            icon={Eye}
            label={t("quiz.reviewAnswers")}
            onPress={() => void openReview(session)}
          />
        ) : null}
        {!passed && !pending && (leftAfter === null || leftAfter > 0) ? (
          <Button
            variant="secondary"
            icon={RefreshCw}
            label={t("quiz.retry")}
            loading={busy}
            onPress={() => void start()}
          />
        ) : null}
        {onNext && nextTitle ? (
          <Button
            variant="tactile"
            iconRight={ArrowRight}
            label={`${t("head.next")}: ${nextTitle}`}
            onPress={onNext}
          />
        ) : null}
      </View>
      {message ? (
        <Text className="font-sans text-sm text-brand">{message}</Text>
      ) : null}
    </Card>
  );
}
