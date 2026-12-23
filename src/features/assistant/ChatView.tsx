import { ArrowLeft, Clock, SquarePen, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import type { AssistantPageContext, AssistantPlacement } from "@/shared/types";
import { Text } from "@/shared/ui";
import { AgentMark, HeaderAction } from "./chat-parts";
import { ChatComposer } from "./ChatComposer";
import { ChatGreeting } from "./ChatGreeting";
import { ChatHistory } from "./ChatHistory";
import { ChatPolicy } from "./ChatPolicy";
import { ChatThread } from "./ChatThread";
import { useChatController } from "./use-chat-controller";

interface ChatViewProps {
  placement: AssistantPlacement;
  /** Read when a question is sent, so the player's position is the one it was asked at. */
  context?: () => AssistantPageContext;
  /** The page the next question carries, shown under the title. */
  pageName?: string;
  onSeek?: (seconds: number) => void;
  /** The tutor's way out when credits run out (the player's Q&A tab). */
  onOpenQnA?: () => void;
  /** Shows a close button; the sheet passes it. */
  onClose?: () => void;
  /** Text the composer starts with (a passage the learner asked about); it is not sent until they send it. */
  initialQuestion?: string;
  /** Continues this conversation instead of starting a new one (the path draft's own session). */
  openSessionId?: string;
  /** Called before a card opens another screen, so a sheet can close first. */
  onNavigate?: () => void;
  /** Offset of the chat's top edge from the screen's, for the keyboard. */
  keyboardOffset?: number;
  /** Extra bottom padding under the composer (the safe-area inset when the chat reaches the screen's edge). */
  bottomInset?: number;
}

/**
 * The one CozX conversation: a thread of questions and streamed answers, history, the composer with its quick asks,
 * and the refusals (policy, credits, plan) the server can give. Used by the floating sheet (general) and the player's tutor tab.
 */
export function ChatView({ placement, context, pageName, onSeek, onOpenQnA, onClose, onNavigate, openSessionId, keyboardOffset = 0, bottomInset = 0, initialQuestion }: ChatViewProps) {
  const { t } = useTranslation("assistant");
  const chat = useChatController({ placement, context, onNavigate, openSessionId, initialQuestion });
  const { variant, turn, history, setHistory, needsPolicy, empty, startNew } = chat;

  const body = history ? (
    <ChatHistory chat={chat} />
  ) : needsPolicy ? (
    <ChatPolicy chat={chat} />
  ) : empty ? (
    <ChatGreeting chat={chat} />
  ) : (
    <ChatThread chat={chat} onSeek={onSeek} onOpenQnA={onOpenQnA} />
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={keyboardOffset} className="flex-1 bg-surface">
      <View className="h-14 flex-row items-center gap-2.5 px-3">
        {history ? <HeaderAction icon={ArrowLeft} label={t("agent.back")} onPress={() => setHistory(false)} /> : <AgentMark size={30} />}
        <View className="flex-1">
          <Text numberOfLines={1} className="font-sans-extrabold text-sm leading-tight">
            {history ? t("agent.historyTitle") : t("agent.title")}
          </Text>
          {history ? null : (
            <Text numberOfLines={1} className={`font-sans text-xs ${turn.running ? "text-ok-strong" : "text-fg-subtle"}`}>
              {turn.reconnecting ? t("agent.reconnecting") : turn.running ? t(`status.${variant}`) : t("agent.ready")}
            </Text>
          )}
        </View>
        <HeaderAction icon={SquarePen} label={t("agent.newChat")} onPress={startNew} />
        <HeaderAction icon={Clock} label={t("panel.history")} onPress={() => setHistory(!history)} />
        {onClose ? <HeaderAction icon={X} label={t("panel.close")} onPress={onClose} /> : null}
      </View>

      <View className="flex-1">{body}</View>

      {history || needsPolicy ? null : <ChatComposer chat={chat} pageName={pageName} bottomInset={bottomInset} />}
    </KeyboardAvoidingView>
  );
}
