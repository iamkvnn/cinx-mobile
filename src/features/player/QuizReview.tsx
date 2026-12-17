import { useTranslation } from "react-i18next";
import { CircleCheck, CircleX } from "lucide-react-native";
import { View } from "react-native";
import type { QuizSessionQuestionResponse, QuizSessionResponse } from "@/shared/types/learning";
import { Badge, Button, Card, Text, colors } from "@/shared/ui";
import { PASS_SCORE, type MatchingAnswer } from "./quiz-answers";

const parse = (raw?: string): unknown => { if (!raw) return null; try { return JSON.parse(raw); } catch { return raw; } };
const asList = (raw?: string) => { const v = parse(raw); return Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : []; };
const asMatches = (raw?: string): MatchingAnswer => { const v = parse(raw); return Array.isArray(v) ? (v as MatchingAnswer) : []; };
const tone = (ok: boolean) => (ok ? "border-ok bg-ok-subtle" : "border-bad bg-bad-subtle");

interface Props {
  session: QuizSessionResponse;
  questions: QuizSessionQuestionResponse[];
  title: string;
  onExit: () => void;
}

/** A submitted attempt, question by question, with the learner's and the right answers. */
export function QuizReview({ session, questions, title, onExit }: Props) {
  const { t } = useTranslation("player");
  const score = session.quizSessionSubmission?.score;
  const passed = typeof score === "number" && score >= PASS_SCORE;
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-2">
        <Text className="flex-1 font-sans-semibold text-lg">{t("quiz.reviewTitle", { title })}</Text>
        {typeof score === "number" ? <Badge tone={passed ? "ok" : "bad"} label={passed ? t("quiz.passed", { s: score.toFixed(1) }) : t("quiz.notPassed", { s: score.toFixed(1) })} /> : null}
      </View>
      {questions.map((q, i) => <ReviewedQuestion key={q.id || i} question={q} number={i + 1} />)}
      <Button variant="secondary" icon="arrow-back" label={t("quiz.back")} onPress={onExit} />
    </View>
  );
}

function ReviewedQuestion({ question: q, number }: { question: QuizSessionQuestionResponse; number: number }) {
  const { t } = useTranslation("player");
  const mine = asList(q.userAnswer);
  const right = asList(q.correctAnswer);
  const score = typeof q.score === "number" ? q.score : 0;
  const verdict = score >= 1 ? "right" : score > 0 ? "partial" : "wrong";
  const options = q.options ?? [];
  const at = (x: string) => options.find((o) => (o.id || o.optionText) === x)?.optionText ?? x;
  return (
    <Card>
      <View className="flex-row items-start gap-2">
        <Text className="flex-1 font-sans-semibold">{number}. {q.questionText}</Text>
        <Badge tone={verdict === "right" ? "ok" : verdict === "partial" ? "warn" : "bad"} label={t(verdict === "right" ? "quiz.correct" : verdict === "partial" ? "quiz.partlyCorrect" : "quiz.incorrect")} />
      </View>
      <View className="gap-2">
        {(!q.questionType || q.questionType === "SINGLE_CHOICE" || q.questionType === "MULTI_CHOICE") && options.map((o) => {
          const id = o.id || "";
          const chose = mine.includes(id);
          const isRight = right.includes(id);
          return (
            <View key={id} className={`flex-row items-center gap-2 rounded-md border px-3 py-2.5 ${chose || isRight ? tone(isRight) : "border-line"}`}>
              <Text className="font-sans flex-1 text-sm">{o.optionText}</Text>
              {chose ? (isRight ? <CircleCheck size={18} color={colors.ok} /> : <CircleX size={18} color={colors.bad} />) : null}
            </View>
          );
        })}
        {(q.questionType === "SHORT_TEXT" || q.questionType === "ESSAY") ? (
          <>
            <Text className="font-sans-semibold text-xs text-fg-subtle">{t("quiz.yourAnswer")}</Text>
            <Text className="font-sans rounded-md bg-soft px-3 py-2.5 text-sm">{mine[0] || t("quiz.empty")}</Text>
            {q.questionType === "SHORT_TEXT" && right[0] ? (
              <>
                <Text className="font-sans-semibold text-xs text-ok-strong">{t("quiz.correctAnswer")}</Text>
                <Text className={`font-sans rounded-md border px-3 py-2.5 text-sm ${tone(true)}`}>{right[0]}</Text>
              </>
            ) : null}
          </>
        ) : null}
        {q.questionType === "ORDERING" && mine.map((id, k) => (
          <View key={id} className={`flex-row items-center gap-2 rounded-md border px-3 py-2.5 ${tone(id === right[k])}`}>
            <Text className="font-sans-bold text-xs">{k + 1}</Text>
            <View className="flex-1">
              <Text className="font-sans text-sm">{at(id)}</Text>
              {id !== right[k] ? <Text className="font-sans text-xs text-bad-strong">{t("quiz.correctWas", { v: at(right[k] ?? "") })}</Text> : null}
            </View>
          </View>
        ))}
        {q.questionType === "MATCHING" && options.filter((o) => o.side !== "RIGHT").map((o) => {
          const id = o.id || "";
          const mineMatch = asMatches(q.userAnswer).find((m) => m.optionId === id)?.matchText ?? "";
          const rightMatch = asMatches(q.correctAnswer).find((m) => m.optionId === id)?.matchText ?? "";
          return (
            <View key={id} className={`gap-0.5 rounded-md border px-3 py-2.5 ${tone(mineMatch === rightMatch)}`}>
              <Text className="font-sans-semibold text-sm">{o.optionText}</Text>
              <Text className="font-sans text-sm">{mineMatch || t("quiz.empty")}</Text>
              {mineMatch !== rightMatch ? <Text className="font-sans text-xs text-bad-strong">{t("quiz.correctWas", { v: rightMatch || "-" })}</Text> : null}
            </View>
          );
        })}
      </View>
      {q.explanation ? (
        <Text className="font-sans rounded-md bg-brand-subtle px-3 py-2.5 text-sm">
          <Text className="font-sans-semibold text-sm text-brand">{t("quiz.explanation")} </Text>
          {q.explanation}
        </Text>
      ) : null}
    </Card>
  );
}
