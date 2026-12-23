import { ArrowUp, AtSign, MapPin, Shrink, Sparkles, SquarePen, Square, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { colors, Text } from "@/shared/ui";
import { ContextMeter } from "./chat-parts";
import { NEAR_FULL, type ChatController } from "./use-chat-controller";

/** Under the thread: the notices, the quick asks, the context menu, the input with its mode and send, and the credit line. */
export function ChatComposer({ chat, pageName, bottomInset }: { chat: ChatController; pageName?: string; bottomInset: number }) {
  const { t } = useTranslation("assistant");
  const { turn, usage, input, setInput, mode, setMode, notice, meterMenu, setMeterMenu, asks, composerOff, pct, placeholder, send, sendAsk, compact, startNew } = chat;
  return (
    <View className="px-3" style={{ paddingBottom: 12 + bottomInset }}>
      {notice ? <Text className="mb-2 font-sans-semibold text-xs text-warn-strong">{notice}</Text> : null}
      {turn.contextUsage && turn.contextUsage.tokens >= Math.max(1, turn.contextUsage.limit) * (turn.contextUsage.warnAt ?? NEAR_FULL / 100) && !composerOff ? (
        <View className="mb-2 h-8 flex-row items-center gap-2 rounded-lg bg-warn-subtle pl-3 pr-1">
          <Text numberOfLines={1} className="flex-1 font-sans-semibold text-xs text-warn-strong">
            {t("agent.nearFull", { pct })}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => void compact()} className="h-7 flex-row items-center gap-1 rounded-md px-2 active:bg-warn-subtle">
            <Shrink size={14} color={colors.warn} />
            <Text className="font-sans-semibold text-xs text-warn-strong">{t("agent.compact")}</Text>
          </Pressable>
        </View>
      ) : null}
      {!turn.running && !composerOff && turn.turns.length > 0 && asks.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="mb-2 grow-0" contentContainerClassName="gap-1.5">
          {asks.map((q) => (
            <Pressable
              key={q.key}
              accessibilityRole="button"
              accessibilityState={{ selected: q.mode ? mode === q.mode : undefined }}
              onPress={() => sendAsk(q)}
              className={`h-9 flex-row items-center gap-1.5 rounded-full border px-3 ${q.mode && mode === q.mode ? "border-brand bg-brand-subtle" : "border-line bg-surface"}`}
            >
              <Sparkles size={14} color={colors.ai} />
              <Text className="font-sans-semibold text-sm">{t(`asks.${q.key}.chip`)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {meterMenu && turn.contextUsage ? (
        <View className="mb-2 self-end rounded-lg border border-line bg-surface p-1">
          <Pressable accessibilityRole="button" onPress={() => { setMeterMenu(false); void compact(); }} className="min-h-10 flex-row items-center gap-2 rounded-md px-3 active:bg-soft">
            <Shrink size={14} color={colors.fgSubtle} />
            <Text className="font-sans-semibold text-xs">{t("agent.compact")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => { setMeterMenu(false); startNew(); }} className="min-h-10 flex-row items-center gap-2 rounded-md px-3 active:bg-soft">
            <SquarePen size={14} color={colors.fgSubtle} />
            <Text className="font-sans-semibold text-xs">{t("agent.startNew")}</Text>
          </Pressable>
        </View>
      ) : null}
      <View className="rounded-2xl border border-line bg-canvas px-2 pb-1.5 pt-1">
        <TextInput
          value={input}
          onChangeText={setInput}
          editable={!composerOff}
          multiline
          placeholder={placeholder}
          placeholderTextColor={colors.fgSubtle}
          accessibilityLabel={placeholder}
          className="max-h-32 min-h-11 px-1.5 py-1.5 font-sans text-sm text-fg"
        />
        <View className="flex-row items-center gap-1">
          <View className="size-7 items-center justify-center">
            <AtSign size={16} color={colors.fgSubtle} />
          </View>
          <View className="min-w-0 flex-1 flex-row items-center gap-1 overflow-hidden">
            {pageName ? (
              <View className="h-6 max-w-40 shrink flex-row items-center gap-1 rounded-full bg-soft px-2">
                <MapPin size={12} color={colors.ai} />
                <Text numberOfLines={1} className="shrink font-sans-semibold text-xs text-fg-muted">
                  {pageName}
                </Text>
              </View>
            ) : null}
            {mode ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t("mode.clear")} onPress={() => setMode(null)} className="h-6 flex-row items-center gap-1 rounded-full bg-brand-subtle pl-2.5 pr-1.5">
                <Text className="font-sans-semibold text-xs text-brand">{t(`mode.${mode}`)}</Text>
                <X size={12} color={colors.brand} />
              </Pressable>
            ) : null}
          </View>
          {turn.contextUsage ? <ContextMeter pct={pct} label={t("agent.contextMeter", { pct })} onPress={() => setMeterMenu(!meterMenu)} /> : null}
          {turn.running ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t("stop")} onPress={turn.stop} className="size-8 items-center justify-center rounded-full border border-line bg-surface active:bg-soft">
              <Square size={12} color={colors.fg} fill={colors.fg} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("send")}
              accessibilityState={{ disabled: composerOff || !input.trim() }}
              disabled={composerOff || !input.trim()}
              onPress={() => send(input)}
              className={`size-8 items-center justify-center rounded-full bg-brand active:bg-brand-hover ${composerOff || !input.trim() ? "opacity-50" : ""}`}
            >
              <ArrowUp size={16} color={colors.white} />
            </Pressable>
          )}
        </View>
      </View>
      <Text className="font-sans mt-1.5 text-center text-xs text-fg-subtle">
        {usage.data ? `${usage.data.limit == null ? t("agent.creditsUnlimited") : t("credits.tooltip", { left: Math.max(0, usage.data.limit - usage.data.used), limit: usage.data.limit })} · ` : ""}
        {t("agent.disclaimer")}
      </Text>
    </View>
  );
}
