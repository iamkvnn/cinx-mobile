import { CircleAlert, TicketPercent, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, TextInput, View } from "react-native";
import { colors } from "@/shared/ui";
import { formatVnd } from "./format";

export type VoucherState = { code: string; discount?: number; error?: string; checking?: boolean } | null;

/** The voucher field on the dark summary: none, applied (with a clear button) or the reason a code failed (cinx-web CartSummary). */
export function VoucherBox({ voucher, onApply, onClear }: { voucher: VoucherState; onApply?: (code: string) => void; onClear?: () => void }) {
  const { t } = useTranslation("cart");
  const [draft, setDraft] = useState(voucher?.error ? voucher.code : "");
  const applied = voucher && voucher.discount != null && !voucher.error;

  if (applied) {
    return (
      <View className="flex-row items-center gap-2.5 rounded-xl bg-pop/15 px-3 py-2.5">
        <TicketPercent size={18} color={colors.pop} />
        <RNText className="min-w-0 flex-1 font-sans-bold text-[13px] leading-[18px] text-pop">
          <RNText className="font-sans-extrabold">{voucher.code}</RNText> · {t("voucher.applied", { amount: formatVnd(voucher.discount ?? 0) })}
        </RNText>
        {onClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("voucher.clear")}
            onPress={() => {
              setDraft("");
              onClear();
            }}
            className="size-10 items-center justify-center rounded-full bg-white/10 active:bg-white/20"
          >
            <X size={16} color={colors.white} />
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (!onApply) return null;
  const submit = () => {
    if (draft.trim()) onApply(draft.trim().toUpperCase());
  };
  const disabled = !draft.trim() || voucher?.checking;

  return (
    <View className="gap-1.5">
      <View className="flex-row gap-2">
        <View className={`h-11 min-w-0 flex-1 flex-row items-center gap-2 rounded-xl border bg-white/10 px-3 ${voucher?.error ? "border-bad" : "border-white/20"}`}>
          <TicketPercent size={16} color="rgba(255,255,255,0.6)" />
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={submit}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            placeholder={t("voucher.placeholder")}
            placeholderTextColor="rgba(255,255,255,0.5)"
            accessibilityLabel={t("voucher.placeholder")}
            className="min-w-0 flex-1 p-0 font-sans-semibold text-sm text-white"
          />
        </View>
        <Pressable accessibilityRole="button" disabled={disabled} onPress={submit} className={`h-11 justify-center rounded-xl bg-white px-3.5 ${disabled ? "opacity-60" : ""}`}>
          <RNText className="font-sans-extrabold text-[13.5px] text-ink">{t("voucher.apply")}</RNText>
        </Pressable>
      </View>
      {voucher?.error ? (
        <View className="flex-row gap-1.5">
          <CircleAlert size={15} color={colors.badSubtle} />
          <RNText className="flex-1 font-sans-bold text-[12.5px] leading-[17px] text-bad-subtle">{voucher.error}</RNText>
          <Pressable accessibilityRole="button" onPress={() => { setDraft(""); onClear?.(); }} className="py-1">
            <RNText className="font-sans-bold text-xs text-white underline">{t("voucher.clear")}</RNText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
