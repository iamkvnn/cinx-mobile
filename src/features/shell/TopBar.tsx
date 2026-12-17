import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Bell, Search, ShoppingCart } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { currentProfileQuery } from "@/features/auth";
import { useCartCount } from "@/features/cart/cart-data";
import { useUnreadCount } from "@/features/notifications/data";
import { Avatar, IconButton, Logo, useTopEdgeStyle } from "@/shared/ui";

/** The learner top bar on a phone (cinx-web LearnNav below md): the mark, search, cart, bell and the account. */
export function TopBar() {
  const router = useRouter();
  const { t } = useTranslation("common");
  const cart = useCartCount().data ?? 0;
  const unread = useUnreadCount().data ?? 0;
  const profile = useQuery(currentProfileQuery).data;
  const edge = useTopEdgeStyle();
  return (
    // on the canvas like the status bar above it; the hairline shows only once content scrolls under it
    <Animated.View style={[{ borderBottomWidth: StyleSheet.hairlineWidth }, edge]}>
      <View className="h-16 flex-row items-center gap-1 bg-canvas px-4">
        <Pressable accessibilityRole="link" onPress={() => router.navigate("/")}>
          <Logo />
        </Pressable>
        <View className="flex-1" />
        <IconButton icon={Search} label={t("nav.search")} onPress={() => router.push("/search")} />
        <IconButton icon={ShoppingCart} label={t("nav.cart")} badge={cart} onPress={() => router.push("/cart")} />
        <IconButton icon={Bell} label={t("notifications.bell")} badge={unread} onPress={() => router.push("/notifications")} />
        <Pressable accessibilityRole="button" accessibilityLabel={t("nav.profile")} onPress={() => router.push("/profile")} className="ml-1 rounded-full border border-line">
          <Avatar name={profile?.name} size={40} />
        </Pressable>
      </View>
    </Animated.View>
  );
}
