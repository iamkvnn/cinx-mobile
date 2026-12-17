import { Bell } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { colors, Text } from "@/shared/ui";
import { useUnreadCount } from "./data";

/** The bell with the unread count, for screen headers. The parent wraps it in a Pressable that opens /notifications. */
export function NotificationBell() {
  const { t } = useTranslation("common");
  const { data = 0 } = useUnreadCount();
  return (
    <View accessible accessibilityLabel={data > 0 ? t("notifications.bellUnread", { n: data }) : t("notifications.bell")} className="size-10 items-center justify-center">
      <Bell size={20} color={colors.fgMuted} />
      {data > 0 ? (
        <View className="absolute right-1 top-1 h-4 min-w-4 items-center justify-center rounded-full border-2 border-surface bg-brand px-1">
          <Text className="font-sans-extrabold text-[10px] leading-3 text-on-brand">{data > 9 ? "9+" : data}</Text>
        </View>
      ) : null}
    </View>
  );
}
