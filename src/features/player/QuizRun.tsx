import { ChevronLeft, ChevronRight, CircleCheck, Clock, Flag } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { QuizLessonResponse } from "@/shared/types/course";
import { Button, ProgressBar, Text, colors } from "@/shared/ui";
import { clock } from "./model";
import { isAnswered, questionKey } from "./quiz-answers";
import { QuizQuestion } from "./QuizQuestion";
import type { QuizSession } from "./quiz-session";

/** The running attempt: progress and timer, the question map, one question at a time, and submit. */
export function QuizRun({ quiz, state }: { quiz: QuizLessonResponse | null; state: QuizSession }) {
  const { t } = useTranslation("player");
  const { questions, answers, flags, at, left, busy, message, setAt, setAnswer, toggleFlag, submit } = state;
  const q = questions[at];
  if (!q) return null;
  const key = questionKey(q);
  const answeredCount = questions.filter((x) =>
    isAnswered(answers[questionKey(x)]),
  ).length;
  const last = at === questions.length - 1;
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <Text className="font-sans-semibold">
          {t("quiz.question", { k: at + 1, n: questions.length })}
        </Text>
        <View className="flex-1">
          <ProgressBar value={(at + 1) / questions.length} />
        </View>
        {quiz?.duration ? (
          <View
            accessibilityLabel={t("quiz.timer")}
            className={`h-8 flex-row items-center gap-1 rounded-md px-2 ${left < 60 ? "bg-bad" : "bg-ink"}`}
          >
            <Clock
              size={14}
              color={left < 60 ? colors.surface : colors.pop}
            />
            <Text className="font-sans-bold text-sm text-on-brand">
              {clock(left)}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="flex-row flex-wrap gap-1.5">
        {questions.map((x, i) => {
          const k = questionKey(x);
          const tint =
            i === at
              ? "bg-brand"
              : flags.has(k)
                ? "bg-warn"
                : isAnswered(answers[k])
                  ? "bg-brand-subtle border border-brand"
                  : "bg-soft";
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={t("quiz.question", {
                k: i + 1,
                n: questions.length,
              })}
              hitSlop={6}
              onPress={() => setAt(i)}
              className={`h-3 w-7 rounded-full ${tint}`}
            />
          );
        })}
      </View>
      <Text className="font-sans-semibold text-lg">{q.questionText}</Text>
      <QuizQuestion
        question={q}
        value={answers[key]}
        onChange={(v) => setAnswer(q, v)}
      />
      {isAnswered(answers[key]) ? (
        <View className="flex-row items-center gap-1">
          <CircleCheck size={14} color={colors.ok} />
          <Text className="font-sans text-xs text-ok-strong">
            {t("quiz.saved")}
          </Text>
        </View>
      ) : null}
      <View className="flex-row gap-2">
        <Button
          variant="secondary"
          icon={ChevronLeft}
          label={t("quiz.prevQ")}
          disabled={at === 0}
          onPress={() => setAt(at - 1)}
          className="flex-1"
        />
        <Button
          variant="secondary"
          icon={Flag}
          label={flags.has(key) ? t("quiz.unflag") : t("quiz.flag")}
          onPress={() => toggleFlag(key)}
          className="flex-1"
        />
      </View>
      {last ? null : (
        <Button
          variant="tactile"
          iconRight={ChevronRight}
          label={t("quiz.nextQ")}
          onPress={() => setAt(at + 1)}
        />
      )}
      <View className="gap-2 border-t border-line pt-3">
        <Text className="font-sans text-sm text-fg-subtle">
          {t("quiz.answered", {
            a: answeredCount,
            n: questions.length,
            f: flags.size,
          })}
        </Text>
        <Button
          variant={last ? "primary" : "secondary"}
          label={t("quiz.submit")}
          loading={busy}
          onPress={() => void submit()}
        />
      </View>
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="font-sans text-sm text-brand"
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}
