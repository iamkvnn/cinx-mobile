import { ListChecks, Clock, Play, RotateCcw, Target, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { getErrorMessage } from "@/shared/api/errors";
import type { QuizLessonResponse } from "@/shared/types/course";
import { Badge, Button, Card, Hairline, Notice, Text, colors } from "@/shared/ui";
import { PASS_SCORE } from "./quiz-answers";
import type { QuizSession } from "./quiz-session";

/** One fact of the start card as an icon-led meta item: the figure in bold, its word after it. */
export function Fact({
  icon: Glyph,
  value,
  label,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
}) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Glyph size={16} color={colors.fgSubtle} />
      <Text className="font-sans text-sm text-fg-muted">
        <Text className="font-sans-extrabold text-sm text-fg">{value}</Text>{" "}
        {label}
      </Text>
    </View>
  );
}

/** The start card: what the quiz asks, the attempts left and done, and the start button. */
export function QuizIntro({ quiz, state }: { quiz: QuizLessonResponse | null; state: QuizSession }) {
  const { t } = useTranslation("player");
  const { submitted, count, attemptsLeft, maxAttempt, canStart, busy, loading, message, sessionsQuery, date, start, openReview } = state;
  const nextAttempt = submitted.length + 1;
  return (
    <Card className="gap-3 p-5">
      <View className="size-14 items-center justify-center self-center rounded-xl bg-brand-subtle">
        <ListChecks size={26} color={colors.brand} />
      </View>
      <Text className="text-center font-sans-extrabold text-xl">
        {submitted.length
          ? t("quiz.ready", { n: nextAttempt })
          : t("quiz.readyFirst")}
      </Text>
      <Text className="font-sans text-center text-sm text-fg-muted">
        {t("quiz.intro")}
      </Text>
      <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-2 py-1">
        <Fact
          icon={ListChecks}
          value={String(count || "-")}
          label={t("quiz.questions")}
        />
        <Fact
          icon={Clock}
          value={quiz?.duration ? `${quiz.duration}′` : t("quiz.selfPaced")}
          label={t("quiz.time")}
        />
        <Fact icon={Target} value="5/10" label={t("quiz.toPass")} />
        <Fact
          icon={RotateCcw}
          value={
            attemptsLeft === null
              ? t("quiz.unlimited")
              : `${attemptsLeft}/${maxAttempt}`
          }
          label={t("quiz.attemptsLeft")}
        />
      </View>
      {submitted.length ? (
        <View className="gap-2">
          <Text className="font-sans-semibold text-sm text-fg-subtle">
            {t("quiz.history")}
          </Text>
          <View className="overflow-hidden rounded-lg bg-canvas">
            {submitted.map((s, i) => {
              const score = s.quizSessionSubmission?.score;
              const passed = typeof score === "number" && score >= PASS_SCORE;
              const pending = s.status === "PENDING_GRADE";
              return (
                <View key={s.id}>
                  {i > 0 ? <Hairline inset={10.5} end={10.5} /> : null}
                  <View className="flex-row items-center gap-2 px-3 py-2">
                    <Text className="font-sans flex-1 text-sm">
                      {t("quiz.attempt", {
                        n: submitted.length - i,
                        date: date(s.endTime || s.startTime),
                      })}
                    </Text>
                    <Badge
                      tone={pending ? "warn" : passed ? "ok" : "bad"}
                      label={
                        pending
                          ? t("quiz.pendingGrade")
                          : passed
                            ? t("quiz.passed", { s: score!.toFixed(1) })
                            : t("quiz.notPassed", {
                                s: (score ?? 0).toFixed(1),
                              })
                      }
                    />
                    {s.isReviewAllowed ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void openReview(s)}
                        className="min-h-11 justify-center px-1"
                      >
                        <Text className="font-sans-semibold text-sm text-brand">
                          {t("quiz.review")}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
      <Button
        variant="tactile"
        size="lg"
        icon={Play}
        label={
          canStart ? t("quiz.start", { n: nextAttempt }) : t("quiz.noAttempts")
        }
        loading={busy || loading}
        disabled={!canStart}
        onPress={() => void start()}
      />
      <Text className="font-sans text-center text-xs text-fg-subtle">
        {t("quiz.hint")}
      </Text>
      {sessionsQuery.isError ? (
        <Notice
          variant="row"
          tone="bad"
          action={
            <Button
              variant="link"
              label={t("state.retry")}
              onPress={() => void sessionsQuery.refetch()}
            />
          }
        >
          {getErrorMessage(sessionsQuery.error, t("quiz.failed"))}
        </Notice>
      ) : null}
      {message ? (
        <Text className="font-sans text-center text-sm text-brand">
          {message}
        </Text>
      ) : null}
    </Card>
  );
}
