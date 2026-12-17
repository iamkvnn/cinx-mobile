import { Plus, RotateCcw, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable } from "react-native";
import { Button, ListSkeleton, Notice, Text } from "@/shared/ui";
import { shortDate } from "./lib";
import type { ChatController } from "./use-chat-controller";

/** The list of earlier conversations, with a new one on top. */
export function ChatHistory({ chat }: { chat: ChatController }) {
  const { t } = useTranslation("assistant");
  const { turn, sessions, startNew, pick } = chat;
  return (
    <FlatList
      data={sessions.data?.items ?? []}
      keyExtractor={(s) => s.id}
      contentContainerClassName="gap-0.5 px-4 pb-6 pt-2"
      ListHeaderComponent={<Button variant="secondary" size="sm" icon={Plus} label={t("agent.newChat")} onPress={startNew} className="mb-2 self-start" />}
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
        <Pressable
          accessibilityRole="button"
          onPress={() => void pick(item.id)}
          className={`min-h-11 flex-row items-center gap-3 rounded-md px-3 py-2.5 active:bg-soft ${item.id === turn.sessionId ? "bg-soft" : ""}`}
        >
          <Text numberOfLines={1} className="flex-1 font-sans-medium text-sm">
            {item.title || t("history.untitled")}
          </Text>
          <Text className="font-sans text-xs text-fg-subtle">{shortDate(item.updatedAt)}</Text>
        </Pressable>
      )}
    />
  );
}
