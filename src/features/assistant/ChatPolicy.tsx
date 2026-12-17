import { ShieldCheck } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { env } from "@/shared/config/env";
import { Button, colors, Text } from "@/shared/ui";
import type { ChatController } from "./use-chat-controller";

/** The AI policy the learner accepts before the first question. */
export function ChatPolicy({ chat }: { chat: ChatController }) {
  const { t } = useTranslation("assistant");
  const { variant, turn, policy, acceptPolicy, policyFailed, setPolicyFailed } = chat;
  return (
    <ScrollView contentContainerClassName="flex-grow items-center justify-center gap-2 px-4 py-6">
      <View className="size-12 items-center justify-center rounded-2xl bg-ai-subtle">
        <ShieldCheck size={24} color={colors.ai} />
      </View>
      <Text className="mt-1 text-center font-sans-extrabold text-base">{t(`policy.title.${variant}`)}</Text>
      <Text className="font-sans text-center text-sm leading-6 text-fg-muted">{t(`policy.text.${variant}`)}</Text>
      {policyFailed ? <Text className="font-sans-bold text-xs text-bad">{t("policy.failed")}</Text> : null}
      <Button
        variant="tactile"
        label={t("policy.accept")}
        loading={acceptPolicy.isPending}
        disabled={!policy.data}
        className="mt-2 self-center"
        onPress={() => {
          setPolicyFailed(false);
          if (policy.data) acceptPolicy.mutate(policy.data.currentVersion, { onSuccess: turn.clearBlocked, onError: () => setPolicyFailed(true) });
        }}
      />
      <Button variant="link" size="sm" label={t("policy.read")} onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/policies`)} />
    </ScrollView>
  );
}
