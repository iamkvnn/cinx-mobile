import { ArrowRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { colors, ErrorState, Skeleton, Text } from "@/shared/ui";
import { AgentMark } from "./chat-parts";
import type { ChatController } from "./use-chat-controller";

/** The empty conversation: the greeting and the quick asks the server offers. */
export function ChatGreeting({ chat }: { chat: ChatController }) {
  const { t } = useTranslation("assistant");
  const { capabilities, asks, sendAsk } = chat;
  return (
    <ScrollView contentContainerClassName="flex-grow items-center justify-center gap-2 px-4 py-6" keyboardShouldPersistTaps="handled">
      <AgentMark size={56} />
      <Text className="mt-1 text-center font-sans-extrabold text-lg">{t("agent.greeting")}</Text>
      <Text className="font-sans max-w-72 text-center text-sm text-fg-muted">{t("agent.greetingText")}</Text>
      <View className="mt-3 w-full gap-2">
        {capabilities.isPending ? (
          <>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </>
        ) : capabilities.isError ? (
          <ErrorState onRetry={() => void capabilities.refetch()} />
        ) : (
          asks.map((q) => (
            <Pressable key={q.key} accessibilityRole="button" onPress={() => sendAsk(q)} className="min-h-11 flex-row items-center justify-between rounded-md border border-line bg-surface px-3.5 py-2.5 active:bg-soft">
              <Text className="flex-1 font-sans-semibold text-sm">{t(`asks.${q.key}.chip`)}</Text>
              <ArrowRight size={16} color={colors.fgSubtle} />
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}
