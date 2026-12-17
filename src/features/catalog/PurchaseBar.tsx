import { Heart, Play, ShoppingCart, Trash2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatVnd } from "@/features/cart/format";
import type { CoursePlanAccess } from "@/features/plans";
import type { CourseResponse } from "@/shared/types";
import { Button, colors } from "@/shared/ui";
import { pricesOf } from "./catalog-model";

export type PurchaseMode = "buy" | "incart" | "owned";

interface PurchaseBarProps {
  course: CourseResponse;
  mode: PurchaseMode;
  plan: CoursePlanAccess | null;
  progress: { done: number; total: number } | null;
  wishlisted: boolean;
  busy: boolean;
  onLearn: () => void;
  onAdd: () => void;
  onBuyNow: () => void;
  onRemove: () => void;
  onViewCart: () => void;
  onToggleWishlist: () => void;
}

/** A square icon-only button in the bar: `primary` is the brand one with the pressed edge. */
function IconAction({ label, onPress, disabled, primary, children }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} className={disabled ? "opacity-50" : ""}>
      {({ pressed }) => (
        <View
          className={`size-11 items-center justify-center rounded-[14px] ${primary ? "bg-brand" : "border-[1.5px] border-line-strong bg-surface"} ${pressed && !primary ? "bg-soft" : ""}`}
          style={primary ? { borderBottomWidth: pressed ? 1 : 4, borderBottomColor: colors.brandDepth, marginTop: pressed ? 3 : 0 } : undefined}
        >
          {children}
        </View>
      )}
    </Pressable>
  );
}

/** The course page's purchase, pinned to the bottom (cinx-web CoursePurchaseBar on a phone): price, wishlist, buy now, add. */
export function PurchaseBar({ course, mode, plan, progress, wishlisted, busy, onLearn, onAdd, onBuyNow, onRemove, onViewCart, onToggleWishlist }: PurchaseBarProps) {
  const { t } = useTranslation("course");
  const insets = useSafeAreaInsets();
  const { effective, was } = pricesOf(course);
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  let content;
  if (plan?.held && mode !== "owned") {
    content = (
      <>
        <RNText className="min-w-0 flex-1 font-sans-extrabold text-sm text-ok-strong">{t("card.inPlan")}</RNText>
        <Button variant="tactile" icon={Play} label={t("card.learnNow")} onPress={onLearn} />
      </>
    );
  } else if (mode === "owned") {
    content = (
      <>
        <View className="min-w-0 flex-1">
          <RNText numberOfLines={1} className="font-sans-extrabold text-sm text-fg">
            {t("bar.owned")}
          </RNText>
          {progress ? (
            <RNText numberOfLines={1} className="font-sans-semibold text-xs text-fg-subtle">
              {t("bar.progress", { x: percent, a: progress.done, b: progress.total })}
            </RNText>
          ) : null}
        </View>
        <Button variant="tactile" icon={Play} label={t("bar.continue")} onPress={onLearn} />
      </>
    );
  } else {
    content = (
      <>
        <View className="min-w-0 flex-1 flex-row flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <RNText className="font-sans-extrabold text-xl text-fg">{formatVnd(effective)}</RNText>
          {was ? <RNText className="font-sans-semibold text-xs text-fg-subtle line-through">{formatVnd(was)}</RNText> : null}
        </View>
        {mode === "incart" ? (
          <>
            <IconAction label={t("bar.remove")} disabled={busy} onPress={onRemove}>
              <Trash2 size={18} color={colors.fg} />
            </IconAction>
            <Button variant="tactile" icon={ShoppingCart} label={t("bar.viewCart")} onPress={onViewCart} />
          </>
        ) : (
          <>
            <IconAction label={wishlisted ? t("bar.unwishlist") : t("bar.wishlist")} onPress={onToggleWishlist}>
              <Heart size={20} color={wishlisted ? colors.bad : colors.fgMuted} fill={wishlisted ? colors.bad : "none"} />
            </IconAction>
            <Button variant="secondary" label={t("bar.buyNow")} disabled={busy} onPress={onBuyNow} />
            <IconAction primary label={t("bar.add")} disabled={busy} onPress={onAdd}>
              <ShoppingCart size={18} color={colors.white} />
            </IconAction>
          </>
        )}
      </>
    );
  }

  return (
    <View accessibilityLabel={t("bar.label")} className="absolute inset-x-0 bottom-0 flex-row items-center gap-2.5 border-t border-line bg-surface px-4 pt-2.5" style={{ paddingBottom: insets.bottom + 10 }}>
      {content}
    </View>
  );
}
