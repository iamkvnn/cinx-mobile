import { ArrowDown, ArrowUp, Check, MoveRight, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { TextField } from "@/features/profile/fields";
import type { ReviewAnswer, ReviewItem } from "@/shared/types/review";
import { colors, Text } from "@/shared/ui";
import { parseList, parseMatches, type MatchingAnswer, type ReviewAnswerValue } from "./answers";

type Mark = "right" | "wrong" | "idle" | "on" | "off";

// the rows are rounded-md with a line ring; a pick is brand, the key green, a wrong pick red
const BOX: Record<Mark, string> = {
  right: "border border-ok bg-ok-subtle",
  wrong: "border border-bad bg-bad-subtle",
  idle: "border border-line bg-surface",
  on: "border-2 border-brand bg-brand-subtle",
  off: "border border-line bg-surface active:bg-soft",
};

/** The number chip of a choice, turning into a tick or a cross once the answer is shown. */
function Dot({ mark, n }: { mark: Mark; n: number }) {
  const fill = mark === "right" ? "bg-ok-strong" : mark === "wrong" ? "bg-bad-strong" : mark === "on" ? "bg-brand" : "bg-soft";
  return (
    <View className={`size-6 items-center justify-center rounded-md ${fill}`}>
      {mark === "right" ? (
        <Check size={14} color={colors.white} strokeWidth={3} />
      ) : mark === "wrong" ? (
        <X size={14} color={colors.white} strokeWidth={3} />
      ) : (
        <Text className={`font-sans-bold text-xs ${mark === "on" ? "text-on-brand" : "text-fg-muted"}`}>{n}</Text>
      )}
    </View>
  );
}

/** "Vì sao" under a checked question. */
export function WhyNote({ text }: { text: string | null | undefined }) {
  const { t } = useTranslation("player");
  if (!text) return null;
  return (
    <View className="rounded-md bg-soft px-4 py-3">
      <Text className="font-sans leading-relaxed">
        <Text className="font-sans-bold text-brand">{t("quiz.explanation")} </Text>
        {text}
      </Text>
    </View>
  );
}

/**
 * A review question in every type, answered and then revealed on the same rows: the rows a learner looked at turn
 * into the key where they are, so nothing jumps. The verdict and key come from the server's answer.
 */
export function ReviewQuestion({ item, value, onChange, result }: { item: ReviewItem; value: ReviewAnswerValue; onChange: (value: ReviewAnswerValue) => void; result: ReviewAnswer | null }) {
  const { t } = useTranslation("player");
  const options = item.options;
  const list = Array.isArray(value) ? value.map((v) => (typeof v === "string" ? v : v.optionId)) : [];
  const right = parseList(result?.correctAnswer);
  const locked = Boolean(result);
  const type = item.questionType;

  if (type === "SINGLE_CHOICE" || type === "MULTI_CHOICE") {
    const multi = type === "MULTI_CHOICE";
    return (
      <View className="gap-2" accessibilityRole={multi ? undefined : "radiogroup"}>
        {options.map((o, i) => {
          const on = multi ? list.includes(o.id) : value === o.id;
          const mark: Mark = !locked ? (on ? "on" : "off") : right.includes(o.id) ? "right" : on ? "wrong" : "idle";
          return (
            <Pressable
              key={o.id}
              accessibilityRole={multi ? "checkbox" : "radio"}
              accessibilityState={{ checked: on, disabled: locked }}
              disabled={locked}
              onPress={() => onChange(multi ? (on ? list.filter((x) => x !== o.id) : [...list, o.id]) : o.id)}
              className={`min-h-12 flex-row items-center gap-3 rounded-md px-3 py-2.5 ${BOX[mark]}`}
            >
              <Dot mark={mark} n={i + 1} />
              <View className="flex-1">
                <Text className="font-sans-semibold">{o.optionText}</Text>
                {locked && on ? <Text className="text-xs font-sans-semibold text-fg-muted">{t("quiz.yourAnswer")}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    );
  }

  if (type === "SHORT_TEXT" || type === "ESSAY") {
    return (
      <View className="gap-2">
        <TextField
          value={String(value ?? "")}
          onChangeText={onChange}
          editable={!locked}
          placeholder={t("quiz.typeAnswer")}
          accessibilityLabel={t("quiz.typeAnswer")}
          className={locked ? (result?.correct ? "border-ok bg-ok-subtle" : "border-bad bg-bad-subtle") : ""}
        />
        {locked && !result?.correct && right[0] ? (
          <View className="flex-row items-center gap-2 rounded-md border border-ok bg-ok-subtle px-3 py-2.5">
            <Check size={16} color={colors.okStrong} />
            <Text className="flex-1 font-sans-semibold">
              {t("quiz.correctAnswer")}: {right[0]}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  if (type === "ORDERING") {
    const text = (id: string) => options.find((o) => (o.id || o.optionText) === id)?.optionText ?? id;
    const move = (from: number, to: number) => {
      if (to < 0 || to >= list.length) return;
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      onChange(next);
    };
    return (
      <View className="gap-2">
        {list.map((id, k) => {
          const mark: Mark = !locked ? "off" : id === right[k] ? "right" : "wrong";
          return (
            <View key={id} className={`min-h-12 flex-row items-center gap-3 rounded-md px-3 py-2 ${mark === "off" ? "border border-line bg-surface" : BOX[mark]}`}>
              <View className="size-7 items-center justify-center rounded-full bg-soft">
                <Text className="font-sans-bold text-xs text-fg-muted">{k + 1}</Text>
              </View>
              <View className="flex-1">
                <Text className="font-sans-semibold">{text(id)}</Text>
                {mark === "wrong" ? <Text className="text-xs font-sans-bold text-bad-strong">{t("quiz.correctWas", { v: text(right[k] ?? "") })}</Text> : null}
              </View>
              {!locked ? (
                <View className="flex-row">
                  <Pressable accessibilityRole="button" accessibilityLabel={t("quiz.moveUp")} disabled={k === 0} hitSlop={6} onPress={() => move(k, k - 1)} className={`size-11 items-center justify-center ${k === 0 ? "opacity-30" : ""}`}>
                    <ArrowUp size={18} color={colors.fgMuted} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={t("quiz.moveDown")} disabled={k === list.length - 1} hitSlop={6} onPress={() => move(k, k + 1)} className={`size-11 items-center justify-center ${k === list.length - 1 ? "opacity-30" : ""}`}>
                    <ArrowDown size={18} color={colors.fgMuted} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    );
  }

  // matching: each left term picks one of the right-hand targets
  const matches = (Array.isArray(value) ? value : []).filter((v): v is MatchingAnswer[number] => typeof v === "object" && v !== null && "optionId" in v);
  const targets = options.filter((o) => o.side === "RIGHT");
  const key = parseMatches(result?.correctAnswer);
  return (
    <View className="gap-2">
      {options
        .filter((o) => o.side !== "RIGHT")
        .map((o) => {
          const current = matches.find((m) => m.optionId === o.id)?.matchText ?? "";
          const want = key.find((m) => m.optionId === o.id)?.matchText ?? "";
          const mark: Mark = !locked ? "off" : current === want ? "right" : "wrong";
          return (
            <View key={o.id} className={`gap-2 rounded-md p-2.5 ${mark === "off" ? "bg-soft" : BOX[mark]}`}>
              <View className="flex-row items-center gap-2 px-1">
                <Text className="flex-1 font-sans-semibold">{o.optionText}</Text>
                <MoveRight size={16} color={colors.fgSubtle} />
              </View>
              {locked ? (
                <Text className="font-sans text-sm text-fg-muted">
                  {current || t("quiz.empty")}
                  {mark === "wrong" ? `  ·  ${t("quiz.correctWas", { v: want || "–" })}` : ""}
                </Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                  {targets.map((r) => {
                    const text = r.optionText || r.id;
                    const on = current === text;
                    return (
                      <Pressable
                        key={r.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        onPress={() => onChange([...matches.filter((m) => m.optionId !== o.id), { optionId: o.id, matchText: text }])}
                        className={`min-h-11 justify-center rounded-full border px-4 ${on ? "border-brand bg-brand-subtle" : "border-line-strong bg-surface"}`}
                      >
                        <Text className={`font-sans-semibold text-sm ${on ? "text-brand" : ""}`}>{r.optionText}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          );
        })}
    </View>
  );
}
