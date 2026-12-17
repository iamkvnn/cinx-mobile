import { useState } from "react";
import { ChevronDown, Lock, MessagesSquare, RefreshCw, RotateCcw, Shrink, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { env } from "@/shared/config/env";
import { Button, colors, Notice, Text } from "@/shared/ui";
import { AssistantAnswer } from "./AssistantAnswer";
import { shortDate } from "./lib";
import type { ChatController } from "./use-chat-controller";

/** The questions and streamed answers, the compaction note on top, and the refusals (failed, credits, plan, stale) at the foot. */
export function ChatThread({ chat, onSeek, onOpenQnA }: { chat: ChatController; onSeek?: (seconds: number) => void; onOpenQnA?: () => void }) {
  const { t } = useTranslation("assistant");
  const { variant, turn, usage, listRef, blockedCode, quota, failed, go, send, onScroll, stickRef, compaction } = chat;
  const [summaryOpen, setSummaryOpen] = useState(false);
  return (
    <FlatList
      ref={listRef}
      data={turn.turns}
      keyExtractor={(item) => item.key}
      contentContainerClassName="gap-4 px-4 pb-4 pt-2"
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      scrollEventThrottle={100}
      onContentSizeChange={() => {
        if (stickRef.current) listRef.current?.scrollToEnd({ animated: false });
      }}
      ListHeaderComponent={
        compaction ? (
          <View className="items-center gap-1.5 pb-2">
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: summaryOpen }} onPress={() => setSummaryOpen(!summaryOpen)} className="h-8 flex-row items-center gap-1.5 rounded-full bg-soft px-3">
              <Shrink size={14} color={colors.fgSubtle} />
              <Text className="font-sans-semibold text-xs text-fg-subtle">{t("agent.compacted", { count: compaction.compactedMessages })}</Text>
              <ChevronDown size={14} color={colors.fgSubtle} style={{ transform: [{ rotate: summaryOpen ? "180deg" : "0deg" }] }} />
            </Pressable>
            {summaryOpen ? <Text className="font-sans rounded-lg bg-soft px-3 py-2 text-xs leading-5 text-fg-muted">{compaction.summary}</Text> : null}
          </View>
        ) : undefined
      }
      renderItem={({ item }) => (
        <View className="gap-2.5">
          <View className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-soft px-3.5 py-2">
            <Text className="font-sans text-sm">{item.message}</Text>
          </View>
          {item.phase !== "failed" || item.text ? (
            <>
              <AssistantAnswer turn={item} variant={variant} sessionId={turn.sessionId} onSeek={onSeek} go={go} />
              {item.phase === "done" ? (
                <View className="-mt-1 flex-row gap-0.5">
                  <Pressable accessibilityRole="button" accessibilityLabel={t("retry")} onPress={() => send(item.message)} className="size-9 items-center justify-center rounded-md active:bg-soft">
                    <RotateCcw size={16} color={colors.fgSubtle} />
                  </Pressable>
                </View>
              ) : null}
            </>
          ) : null}
        </View>
      )}
      ListFooterComponent={
        <View className="gap-3">
          {failed ? (
            <Notice
              variant="card"
              tone="bad"
              icon={TriangleAlert}
              title={t(`errors.failed.${variant}`)}
              text={t(`errors.failed.text.${variant}`)}
              action={<Button variant="secondary" size="sm" icon={RotateCcw} label={t("retry")} onPress={() => send(failed.message)} className="self-start" />}
            />
          ) : null}
          {quota ? (
            <Notice
              variant="card"
              tone="warn"
              icon={Lock}
              title={t("errors.quota.title")}
              text={`${t("errors.quota.text", { used: usage.data?.used ?? usage.data?.limit ?? 0, limit: usage.data?.limit ?? 0, date: shortDate(usage.data?.resetsAt) })}${onOpenQnA ? ` ${t("errors.quota.qna")}` : ""}`}
              action={onOpenQnA ? <Button variant="secondary" size="sm" icon={MessagesSquare} label={t("errors.quota.openQnA")} onPress={onOpenQnA} className="self-start" /> : undefined}
            />
          ) : blockedCode === "FEATURE_NOT_ENTITLED" ? (
            <Notice
              variant="card"
              tone="warn"
              icon={Lock}
              title={t("errors.entitled.title")}
              action={<Button variant="secondary" size="sm" label={t("errors.entitled.plans")} onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/plans`)} className="self-start" />}
            />
          ) : blockedCode ? (
            <Notice
              variant="card"
              tone="warn"
              icon={RefreshCw}
              title={t("errors.stale.title")}
              text={t("errors.stale.text")}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={RotateCcw}
                  label={t("retry")}
                  onPress={() => {
                    turn.clearBlocked();
                    void usage.refetch();
                  }}
                  className="self-start"
                />
              }
            />
          ) : null}
        </View>
      }
    />
  );
}
