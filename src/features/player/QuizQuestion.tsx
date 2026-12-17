import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, Check, ChevronDown } from "lucide-react-native";
import { Pressable, TextInput, View } from "react-native";
import type { QuizSessionQuestionResponse } from "@/shared/types/learning";
import { Sheet, Text, colors } from "@/shared/ui";
import type { MatchingAnswer, QuizAnswer } from "./quiz-answers";

interface Props {
  question: QuizSessionQuestionResponse;
  value: QuizAnswer | undefined;
  onChange: (value: QuizAnswer) => void;
}

function Choice({ index, label, on, multi, onPress }: { index: number; label?: string; on: boolean; multi: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole={multi ? "checkbox" : "radio"}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      className={`min-h-14 flex-row items-center gap-3 rounded-lg border px-3 py-2 ${on ? "border-brand bg-brand-subtle" : "border-line-strong bg-surface active:bg-soft"}`}
    >
      <View className={`size-8 items-center justify-center rounded-md ${on ? "bg-brand" : "bg-soft"}`}>
        {on ? <Check size={18} color={colors.surface} /> : <Text className="font-sans-bold text-sm text-fg-muted">{String.fromCharCode(65 + index)}</Text>}
      </View>
      <Text className="font-sans flex-1 text-base">{label}</Text>
    </Pressable>
  );
}

/** One question with its own input by type: single, multi, short text and essay, matching, ordering. */
export function QuizQuestion({ question, value, onChange }: Props) {
  const { t } = useTranslation("player");
  const [pickFor, setPickFor] = useState<string | null>(null);
  const list = Array.isArray(value) ? value.map((v) => (typeof v === "string" ? v : v.optionId)) : [];
  const options = question.options ?? [];

  if (question.questionType === "MULTI_CHOICE") {
    return (
      <View className="gap-2">
        {options.map((o, i) => {
          const id = o.id || "";
          const on = list.includes(id);
          return <Choice key={id} index={i} label={o.optionText} on={on} multi onPress={() => onChange(on ? list.filter((x) => x !== id) : [...list, id])} />;
        })}
      </View>
    );
  }

  if (question.questionType === "SHORT_TEXT" || question.questionType === "ESSAY") {
    const essay = question.questionType === "ESSAY";
    return (
      <TextInput
        value={String(value ?? "")}
        onChangeText={onChange}
        multiline
        placeholder={t("quiz.typeAnswer")}
        placeholderTextColor={colors.fgSubtle}
        textAlignVertical="top"
        className={`rounded-lg border border-line-strong bg-canvas p-3 font-sans text-base text-fg ${essay ? "min-h-48" : "min-h-20"}`}
      />
    );
  }

  if (question.questionType === "MATCHING") {
    const matches = (Array.isArray(value) ? value : []).filter((v): v is MatchingAnswer[number] => typeof v === "object" && v !== null && "optionId" in v);
    const right = options.filter((o) => o.side === "RIGHT" && o.optionText);
    return (
      <View className="gap-3">
        {options.filter((o) => o.side !== "RIGHT").map((o) => {
          const id = o.id || "";
          const current = matches.find((m) => m.optionId === id)?.matchText;
          return (
            <View key={id} className="gap-1.5">
              <Text className="font-sans-semibold text-base">{o.optionText}</Text>
              <Pressable accessibilityRole="button" onPress={() => setPickFor(id)} className="min-h-12 flex-row items-center justify-between rounded-lg border border-line-strong bg-surface px-3 active:bg-soft">
                <Text className={current ? "flex-1" : "flex-1 text-fg-subtle"}>{current || t("quiz.selectMatch")}</Text>
                <ChevronDown size={18} color={colors.fgMuted} />
              </Pressable>
            </View>
          );
        })}
        <Sheet open={pickFor !== null} onClose={() => setPickFor(null)} title={t("quiz.selectMatch")}>
          {right.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              onPress={() => {
                if (pickFor) onChange([...matches.filter((m) => m.optionId !== pickFor), { optionId: pickFor, matchText: r.optionText || "" }]);
                setPickFor(null);
              }}
              className="min-h-12 justify-center px-4 active:bg-soft"
            >
              <Text>{r.optionText}</Text>
            </Pressable>
          ))}
        </Sheet>
      </View>
    );
  }

  if (question.questionType === "ORDERING") {
    const move = (from: number, to: number) => {
      if (to < 0 || to >= list.length || from === to) return;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      onChange(next);
    };
    return (
      <View className="gap-2">
        {list.map((id, i) => (
          <View key={id} className="min-h-14 flex-row items-center gap-3 rounded-lg border border-line-strong bg-surface px-3 py-2">
            <View className="size-7 items-center justify-center rounded-full bg-soft">
              <Text className="font-sans-bold text-xs">{i + 1}</Text>
            </View>
            <Text className="font-sans flex-1 text-base">{options.find((o) => (o.id || o.optionText) === id)?.optionText ?? id}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t("quiz.moveUp")} disabled={i === 0} onPress={() => move(i, i - 1)} className={`size-11 items-center justify-center ${i === 0 ? "opacity-30" : ""}`}>
              <ArrowUp size={20} color={colors.fgMuted} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t("quiz.moveDown")} disabled={i === list.length - 1} onPress={() => move(i, i + 1)} className={`size-11 items-center justify-center ${i === list.length - 1 ? "opacity-30" : ""}`}>
              <ArrowDown size={20} color={colors.fgMuted} />
            </Pressable>
          </View>
        ))}
      </View>
    );
  }

  // single choice, and anything unknown
  return (
    <View className="gap-2">
      {options.map((o, i) => {
        const id = o.id || "";
        return <Choice key={id} index={i} label={o.optionText} on={value === id} multi={false} onPress={() => onChange(id)} />;
      })}
    </View>
  );
}
