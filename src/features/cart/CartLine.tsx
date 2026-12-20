import { useRouter } from "expo-router";
import { Ban, CircleCheck, Heart, Play, Square, SquareCheck, Trash } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { CourseImage } from "@/features/catalog/CourseImage";
import type { CartLine as CartLineModel } from "@/shared/types";
import { colors } from "@/shared/ui";
import { priceOf, titleOf } from "./cart-data";
import { formatVnd } from "./format";

const PINK = "#be185d";

export function CartCheckbox({ checked, label, onPress, text }: { checked: boolean; label: string; onPress: () => void; text?: string }) {
  const Icon = checked ? SquareCheck : Square;
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress}
      className="min-h-11 min-w-11 flex-row items-center gap-2 self-start">
      <Icon size={22} color={checked ? colors.brand : colors.fgMuted} />
      {text ? <RNText className="font-sans-bold text-sm text-fg">{text}</RNText> : null}
    </Pressable>
  );
}

interface CartLineProps {
  line: CartLineModel;
  selected: boolean;
  onSelect: () => void;
  wished: boolean;
  busy: boolean;
  onToggleWish: () => void;
  onRemove: () => void;
}

/**
 * One course in the cart as cinx-web draws it on a phone: a small picture beside title, instructor and price, the actions on
 * their own line below; a stopped or already-owned course is tinted and says so.
 */
export function CartLine({ line, selected, onSelect, wished, busy, onToggleWish, onRemove }: CartLineProps) {
  const { t } = useTranslation(["cart", "mShop"]);
  const router = useRouter();
  const { price, was } = priceOf(line);
  const title = titleOf(line, t("line.untitled"));
  const flag = !line.sellable ? "stopped" : line.owned ? "owned" : null;
  const off = was ? Math.round((1 - price / was) * 100) : 0;
  const tone = flag === "stopped" ? "border-[#fecaca] bg-[#fff5f5]" : flag === "owned" ? "border-brand-subtle bg-brand-subtle" : "border-line bg-surface";
  const instructor = line.course?.instructor?.name;
  const open = () => router.push({ pathname: "/courses/[id]", params: { id: line.courseId } });

  return (
    <View className={`gap-2 rounded-2xl border p-3 ${tone}`}>
      <View className="flex-row">
        {!flag ? <CartCheckbox checked={selected} label={t("line.selectLabel", { title })} onPress={onSelect} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={open} className="flex-1 flex-row gap-3">
          <View className={`w-24 self-start ${flag === "stopped" ? "opacity-75" : ""}`}>
            <CourseImage uri={line.course?.images?.[0]?.imageUrl} className="aspect-[4/3] w-full" rounded="rounded-lg" />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <RNText numberOfLines={2} className="font-sans-extrabold text-sm leading-[19px] text-fg">
              {title}
            </RNText>
            {instructor ? (
              <RNText numberOfLines={1} className="font-sans-semibold text-xs text-fg-muted">
                {t("line.by", { name: instructor })}
              </RNText>
            ) : null}
            {flag === "stopped" ? (
              <View className="flex-row items-center gap-1.5">
                <Ban size={14} color={colors.badStrong} />
                <RNText className="flex-1 font-sans-extrabold text-xs text-bad-strong">{t("mShop:cart.unavailable")}</RNText>
              </View>
            ) : flag === "owned" ? (
              <View className="flex-row items-center gap-1.5">
                <CircleCheck size={14} color={colors.brand} />
                <RNText className="flex-1 font-sans-extrabold text-xs text-brand">{t("line.owned")}</RNText>
              </View>
            ) : (
              <View className="flex-row flex-wrap items-baseline gap-x-2 gap-y-1">
                <RNText className="font-sans-extrabold text-lg leading-[22px] text-fg">{formatVnd(price)}</RNText>
                {was ? (
                  <>
                    <RNText className="font-sans-semibold text-[12.5px] text-fg-subtle line-through">{formatVnd(was)}</RNText>
                    <View className="h-[22px] justify-center rounded-[7px] bg-pop-subtle px-2">
                      <RNText className="font-sans-extrabold text-[11px] text-on-pop">{t("line.off", { p: off })}</RNText>
                    </View>
                  </>
                ) : null}
              </View>
            )}
          </View>
        </Pressable>
      </View>

      {flag ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={flag === "stopped" ? onRemove : () => router.push({ pathname: "/learn/[courseId]", params: { courseId: line.courseId } })}
          className={`h-[34px] flex-row items-center justify-center gap-1.5 self-start rounded-[10px] bg-ink px-3 ${busy ? "opacity-60" : ""}`}
        >
          {flag === "stopped" ? <Trash size={14} color={colors.white} /> : <Play size={14} color={colors.white} />}
          <RNText className="font-sans-extrabold text-[12.5px] text-white">{flag === "stopped" ? t("line.stoppedAction") : t("line.ownedAction")}</RNText>
        </Pressable>
      ) : null}

      <View className="-mx-1.5 flex-row gap-1.5 border-t border-dashed border-line pt-1.5">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: wished }}
          accessibilityLabel={t("line.wishLabel", { title })}
          disabled={busy}
          onPress={onToggleWish}
          className={`h-8 flex-row items-center gap-1.5 rounded-[10px] px-2.5 active:bg-soft ${busy ? "opacity-60" : ""}`}
        >
          <Heart size={14} color={wished ? PINK : colors.fgMuted} fill={wished ? PINK : "none"} />
          <RNText className="font-sans-bold text-[12.5px]" style={{ color: wished ? PINK : colors.fgMuted }}>
            {wished ? t("line.wished") : t("line.wish")}
          </RNText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("line.removeLabel", { title })}
          disabled={busy}
          onPress={onRemove}
          className={`h-8 flex-row items-center gap-1.5 rounded-[10px] px-2.5 active:bg-soft ${busy ? "opacity-60" : ""}`}
        >
          <Trash size={14} color={colors.fgMuted} />
          <RNText className="font-sans-bold text-[12.5px] text-fg-muted">{t("line.remove")}</RNText>
        </Pressable>
      </View>
    </View>
  );
}
