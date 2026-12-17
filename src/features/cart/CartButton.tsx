import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { Icon } from "@/shared/ui";
import { useCartCount } from "./cart-data";

/** The cart icon with the number of courses in it; opens the cart. */
export function CartButton() {
  const router = useRouter();
  const { t } = useTranslation("mShop");
  const count = useCartCount().data ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("cart.button", { n: count })}
      hitSlop={4}
      onPress={() => router.push("/cart")}
      className="size-11 items-center justify-center"
    >
      <Icon name="cart-outline" size={24} />
      {count > 0 ? (
        <View className="absolute right-0.5 top-1 h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1">
          <RNText className="font-sans-bold text-xs text-on-brand">{count > 9 ? "9+" : count}</RNText>
        </View>
      ) : null}
    </Pressable>
  );
}
