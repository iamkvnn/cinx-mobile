import { useState } from "react";
import { MemorySettings } from "./MemorySettings";
import { Plus, RotateCcw, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { Alert, FlatList, Pressable, View } from "react-native";
import { Button, ListSkeleton, Notice, Text } from "@/shared/ui";
import { shortDate } from "./lib";
import type { ChatController } from "./use-chat-controller";

/** The list of earlier conversations, with a new one on top. */
export function ChatHistory({ chat }: { chat: ChatController }) {
  const { t } = useTranslation("assistant");
  const { turn, sessions, startNew, pick } = chat;
  const [memory, setMemory] = useState(false);
  function remove(id: string) {
    Alert.alert(t("agent.deleteChat"), t("agent.deleteConfirm"), [
      { text: t("memory.keep"), style: "cancel" },
      { text: t("agent.deleteChat"), style: "destructive", onPress: async () => {
        try {
          await AssistantApi.deleteSession(id);
          const active = turn.sessionId === id;
          if (active) startNew();
          const result = await sessions.refetch();
          const next = result.data?.items.find((item) => item.id !== id);
          if (active && next && !result.isError) await pick(next.id);
        } catch (error) {
          Alert.alert(t(toApiError(error)?.code === "SESSION_HAS_ACTIONS" ? "agent.deletePending" : "agent.deleteFailed"));
        }
      } },
    ]);
  }
  if (memory) return <MemorySettings onBack={() => setMemory(false)} />;
  return (
    <FlatList
      data={sessions.data?.items ?? []}
      keyExtractor={(s) => s.id}
      contentContainerClassName="gap-0.5 px-4 pb-6 pt-2"
      ListHeaderComponent={<>
        <Button variant="secondary" size="sm" icon={Plus} label={t("agent.newChat")} onPress={startNew} className="mb-2 self-start" />
        <Button variant="secondary" size="sm" label={t("agent.manageMemory")} onPress={() => setMemory(true)} className="mb-3 self-start" />
      </>}
      ListEmptyComponent={
        sessions.isPending ? (
          <ListSkeleton rows={3} />
        ) : sessions.isError ? (
          <Notice
            variant="card"
            tone="bad"
            icon={TriangleAlert}
            title={t("history.error")}
            action={<Button variant="secondary" size="sm" icon={RotateCcw} label={t("retry")} onPress={() => void sessions.refetch()} className="self-start" />}
          />
        ) : (
          <Text className="font-sans py-6 text-center text-sm text-fg-subtle">{t("history.empty")}</Text>
        )
      }
      renderItem={({ item }) => (
        <View className="flex-row items-center">
        <Pressable
          accessibilityRole="button"
          onPress={() => void pick(item.id)}
          className={`min-h-11 flex-1 flex-row items-center gap-3 rounded-md px-3 py-2.5 active:bg-soft ${item.id === turn.sessionId ? "bg-soft" : ""}`}
        >
          <Text numberOfLines={1} className="flex-1 font-sans-medium text-sm">
            {item.title || t("history.untitled")}
          </Text>
          <Text className="font-sans text-xs text-fg-subtle">{shortDate(item.updatedAt)}</Text>
        </Pressable>
        <Button variant="secondary" size="sm" label={t("agent.deleteChat")} disabled={turn.running} onPress={() => remove(item.id)} />
        </View>
      )}
    />
  );
}
