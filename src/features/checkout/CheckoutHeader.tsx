import { ShieldCheck } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text as RNText, View } from "react-native";
import { colors, Logo } from "@/shared/ui";

const STEPS = ["cart", "checkout", "done"] as const;

/** The focused header of paying (cinx-web CheckoutHeader on a phone): the mark, where the buyer is in three steps, the reassurance. */
export function CheckoutHeader({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useTranslation("cart");
  return (
    <View className="h-16 flex-row items-center gap-4 border-b border-line bg-surface px-4">
      <Logo />
      <RNText className="font-sans-semibold text-sm text-fg-muted">{t("header.stepOf", { n: step, name: t(`header.${STEPS[step - 1]}`) })}</RNText>
      <View className="ml-auto" accessibilityLabel={t("header.secure")}>
        <ShieldCheck size={16} color={colors.okStrong} />
      </View>
    </View>
  );
}
