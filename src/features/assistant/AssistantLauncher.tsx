import { usePathname } from "expo-router";
import { useTranslation } from "react-i18next";
import { Modal, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { selectCanUseAssistant, useAuthStore } from "@/features/auth";
import { ChatView } from "./ChatView";
import { useAssistantSheet } from "./launcher-store";

const NONE = { context: () => ({}) } as const;

/** The general CozX sheet, opened from the CozX tab (as the web's phone tab bar does). */
export function AssistantLauncher() {
  const { t } = useTranslation("assistant");
  const allowed = useAuthStore(selectCanUseAssistant);
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const open = useAssistantSheet((s) => s.open);
  const setOpen = useAssistantSheet((s) => s.setOpen);
  if (!allowed) return null;
  const page = pathname.startsWith("/learning") ? t("pages.myLearning") : t("pages.home");

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
      <View className="flex-1 bg-surface" style={{ paddingTop: Platform.OS === "android" ? insets.top : 0 }}>
        <ChatView placement="home" context={NONE.context} pageName={page} onClose={() => setOpen(false)} onNavigate={() => setOpen(false)} bottomInset={insets.bottom} />
      </View>
    </Modal>
  );
}
