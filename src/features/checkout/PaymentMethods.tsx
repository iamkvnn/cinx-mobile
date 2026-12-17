import { CreditCard, QrCode, Wallet, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { colors } from "@/shared/ui";
import type { PaymentMethod } from "./api";

const METHODS: { key: PaymentMethod; icon: LucideIcon }[] = [
  { key: "vnpay", icon: QrCode },
  { key: "momo", icon: Wallet },
  { key: "card", icon: CreditCard },
];

/** The payment gateways as a radio group of short rows: VNPay, MoMo and an international card (cinx-web PaymentMethods on a phone). */
export function PaymentMethods({ value, onChange }: { value: PaymentMethod; onChange: (value: PaymentMethod) => void }) {
  const { t } = useTranslation("cart");
  return (
    <View accessibilityRole="radiogroup" className="gap-2.5">
      {METHODS.map(({ key, icon: Icon }) => {
        const checked = value === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => onChange(key)}
            className={`flex-row items-center gap-3 rounded-2xl p-3 pr-3.5 ${checked ? "border-2 border-brand bg-brand-subtle/40" : "border-[1.5px] border-line-strong bg-surface active:bg-soft"}`}
          >
            <View className="size-9 items-center justify-center rounded-[11px] bg-soft">
              <Icon size={18} color={colors.fg} />
            </View>
            <View className="min-w-0 flex-1 gap-0.5">
              <RNText className="font-sans-extrabold text-sm text-fg">{t(`checkout.methods.${key}.title`)}</RNText>
              <RNText className="font-sans-semibold text-xs leading-[17px] text-fg-muted">{t(`checkout.methods.${key}.text`)}</RNText>
            </View>
            {checked ? (
              <View className="size-[18px] items-center justify-center rounded-full border-2 border-brand">
                <View className="size-2 rounded-full bg-brand" />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
