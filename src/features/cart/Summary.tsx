import { Infinity as InfinityIcon, ShieldCheck, TriangleAlert } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text as RNText, View, type LayoutChangeEvent } from "react-native";
import { Dashed, InkCard } from "@/features/catalog/ink";
import type { CartLine } from "@/shared/types";
import { colors } from "@/shared/ui";
import { priceOf } from "./cart-data";
import { formatVnd } from "./format";
import { VoucherBox, type VoucherState } from "./VoucherBox";

/** What the buyable lines add up to, as the server will price them. */
export function totalsOf(lines: CartLine[], discount: number) {
  const buyable = lines.filter((l) => l.sellable && !l.owned);
  const sold = buyable.reduce((sum, l) => sum + priceOf(l).price, 0);
  const original = buyable.reduce((sum, l) => sum + (priceOf(l).was ?? priceOf(l).price), 0);
  return { original, sold, total: Math.max(0, sold - discount) };
}

function Row({ label, value, save }: { label: string; value: string; save?: boolean }) {
  return (
    <View className="flex-row justify-between gap-2.5">
      <RNText className="flex-1 font-sans-semibold text-sm leading-[19px] text-white/70">{label}</RNText>
      <RNText className={`font-sans-extrabold text-sm ${save ? "text-pop" : "text-white"}`}>{value}</RNText>
    </View>
  );
}

interface SummaryProps {
  lines: CartLine[];
  /** The voucher in play: its code, the preview's discount once applied, or the message of a failed check. */
  voucher: VoucherState;
  /** Omitted on checkout, where the voucher is read-only. */
  onApply?: (code: string) => void;
  onClear?: () => void;
  blocked?: { kind: "stopped" | "owned"; count: number } | null;
  title: string;
  eyebrow?: string;
  /** Replaces the lifetime and safe-payment footnotes. */
  footnote?: ReactNode;
  /** Drawn under the total (checkout's error). */
  action?: ReactNode;
  children?: ReactNode;
}

/** The summary as the course page's dark ticket, torn above the total: voucher, original price, discounts, total, footnotes (cinx-web CartSummary). */
export function Summary({ lines, voucher, onApply, onClear, blocked, title, eyebrow, footnote, action, children }: SummaryProps) {
  const { t } = useTranslation("cart");
  const [tearY, setTearY] = useState<number | null>(null);
  const discount = voucher?.discount ?? 0;
  const { original, sold, total } = totalsOf(lines, discount);
  const applied = voucher && voucher.discount != null && !voucher.error;
  const onTear = (e: LayoutChangeEvent) => setTearY(e.nativeEvent.layout.y);

  return (
    <View>
      <InkCard className="rounded-2xl">
        <View className="gap-3 p-5">
          {eyebrow ? <RNText className="font-sans-extrabold text-xs uppercase tracking-[0.6px] text-pop">{eyebrow}</RNText> : null}
          <RNText className={`font-sans-extrabold text-xl text-white ${eyebrow ? "-mt-2" : ""}`}>{title}</RNText>
          {children}
          {onApply && onClear ? <VoucherBox voucher={voucher} onApply={onApply} onClear={onClear} /> : applied ? <VoucherBox voucher={voucher} onApply={() => {}} onClear={() => {}} /> : null}
          <Row label={t("summary.original")} value={formatVnd(original)} />
          {original > sold ? <Row save label={t("summary.courseDiscount")} value={`−${formatVnd(original - sold)}`} /> : null}
          {applied ? <Row save label={t("summary.voucher", { code: voucher.code })} value={`−${formatVnd(discount)}`} /> : null}
          <View onLayout={onTear} className="mt-1 flex-row items-center justify-between gap-2.5 pt-4">
            <View className="absolute inset-x-0 top-0">
              <Dashed color="rgba(255,255,255,0.25)" />
            </View>
            <RNText className="font-sans-semibold text-base text-white">{t("summary.total")}</RNText>
            <RNText className="font-sans-extrabold text-3xl text-white">{formatVnd(total)}</RNText>
          </View>
          {blocked ? (
            <View className="flex-row gap-2.5 rounded-xl bg-warn-subtle p-3">
              <TriangleAlert size={17} color={colors.warn} />
              <RNText className="flex-1 font-sans-bold text-[12.5px] leading-[18px] text-warn-strong">
                {t(blocked.kind === "stopped" ? "summary.blockedStopped" : "summary.blockedOwned", { count: blocked.count })}
              </RNText>
            </View>
          ) : null}
          {action}
          <View className="gap-2 pt-1">
            {footnote ?? (
              <>
                <Foot icon={<InfinityIcon size={15} color={colors.pop} />} text={t("summary.lifetime")} />
                <Foot icon={<ShieldCheck size={15} color={colors.pop} />} text={t("summary.safe")} />
              </>
            )}
          </View>
        </View>
      </InkCard>
      {/* the tear: two notches in the page colour where the dashed line meets the edges */}
      {tearY !== null ? (
        <>
          <View pointerEvents="none" className="absolute -left-3 size-6 rounded-full bg-canvas" style={{ top: tearY - 11 }} />
          <View pointerEvents="none" className="absolute -right-3 size-6 rounded-full bg-canvas" style={{ top: tearY - 11 }} />
        </>
      ) : null}
    </View>
  );
}

/** A footnote line on the ticket: an icon and a sentence. */
export function Foot({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <View className="flex-row items-center gap-2">
      {icon}
      <RNText className="flex-1 font-sans-semibold text-[12.5px] leading-[17px] text-white/65">{text}</RNText>
    </View>
  );
}
