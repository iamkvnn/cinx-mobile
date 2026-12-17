import { useState } from "react";
import { Check, CircleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { Badge, Button, Sheet, Text, colors, haptic } from "@/shared/ui";
import type { VideoQuestionResponse } from "@/shared/types/course";
import { clock } from "./model";

export type AnswerResult = "ok" | "wrong" | "error";

interface Props {
  open: boolean;
  onClose: () => void;
  question: VideoQuestionResponse;
  index: number;
  total: number;
  /** Resolves "ok" when the answer is right: the video resumes. */
  onAnswer: (optionIds: string[]) => Promise<AnswerResult>;
  onRewind: () => void;
}

/** The in-video checkpoint (mount it with `key` = the question id so a new question starts clean): the video is paused until the learner answers right or rewinds 30 s. */
export function VideoQuestionSheet({ open, onClose, question, index, total, onAnswer, onRewind }: Props) {
  const { t } = useTranslation("player");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AnswerResult>();
  const multi = question.questionType === "MULTI_CHOICE";

  function toggle(id: string) {
    setResult(undefined);
    setSelected((current) => (multi ? (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]) : [id]));
  }

  async function submit() {
    if (!selected.length || busy) return;
    setBusy(true);
    const outcome = await onAnswer(selected);
    setBusy(false);
    if (outcome === "ok") haptic.success();
    else {
      if (outcome === "wrong") haptic.error();
      setResult(outcome);
    }
  }

  const hint = result === "wrong" ? t("vq.wrong") : result === "error" ? t("quiz.failed") : multi ? t("vq.multi", { n: selected.length }) : t("vq.single");

  return (
    <Sheet open={open} onClose={onClose} title={t("vq.stop", { t: clock(question.timestampSeconds ?? 0) })}>
      <ScrollView contentContainerClassName="gap-3 p-4" keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between">
          <Badge tone="warn" label={t("vq.count", { k: index + 1, n: total })} />
        </View>
        <Text className="font-sans-semibold text-lg">{question.questionText}</Text>
        <View accessibilityRole={multi ? undefined : "radiogroup"} className="gap-2">
          {(question.options ?? []).map((option, i) => {
            const id = option.id || option.optionText || String(i);
            const on = selected.includes(id);
            return (
              <Pressable
                key={id}
                accessibilityRole={multi ? "checkbox" : "radio"}
                accessibilityState={{ checked: on }}
                onPress={() => toggle(id)}
                className={`min-h-14 flex-row items-center gap-3 rounded-lg border px-3 py-2 ${on ? "border-brand bg-brand-subtle" : "border-line-strong bg-surface active:bg-soft"}`}
              >
                <View className={`size-8 items-center justify-center rounded-md ${on ? "bg-brand" : "bg-soft"}`}>
                  {on ? <Check size={18} color={colors.surface} /> : <Text className="font-sans-bold text-sm text-fg-muted">{String.fromCharCode(65 + i)}</Text>}
                </View>
                <Text className="font-sans flex-1 text-base">{option.optionText}</Text>
              </Pressable>
            );
          })}
        </View>
        <View className="flex-row items-center gap-2">
          {result ? <CircleAlert size={16} color={result === "wrong" ? colors.bad : colors.fgMuted} /> : null}
          <Text accessibilityLiveRegion="polite" className={`font-sans flex-1 text-sm ${result ? "font-sans-semibold text-bad" : "text-fg-muted"}`}>
            {hint}
          </Text>
        </View>
        <View className="flex-row gap-2">
          <Button variant="secondary" icon="play-back" label={t("vq.rewind")} onPress={onRewind} className="flex-1" />
          <Button label={t("vq.answer")} icon="arrow-forward" loading={busy} disabled={!selected.length} onPress={() => void submit()} className="flex-1" />
        </View>
      </ScrollView>
    </Sheet>
  );
}
