import { useRouter } from "expo-router";
import { ArrowRight, Compass, Heart, ShoppingCart, Trash, WifiOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, ScrollView, Text as RNText, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, colors, EmptyState, ListSkeleton, RollingNumber, Screen, SwipeRow, useCollapsingHeader, Notice } from "@/shared/ui";
import { CourseImage } from "@/features/catalog/CourseImage";
import { CartCheckbox, CartLine } from "./CartLine";
import { selectedCourseIds, forgetVoucher, priceOf, useCartActions, useCartLines, useVoucherPreview, useWishlistLines, voucherErrorKey, voucherWasAccepted, type AddResult, type WishLine } from "./cart-data";
import { formatVnd } from "./format";
import { Summary, totalsOf } from "./Summary";
import type { VoucherState } from "./VoucherBox";

const PINK = "#be185d";

/** The cart (cinx-web CartPage on a phone): the lines, the dark summary with the voucher, the wishlist strip, and one pinned action to checkout. */
export function CartScreen() {
  const { t } = useTranslation(["cart", "common"]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cart = useCartLines();
  const wishlist = useWishlistLines();
  const actions = useCartActions();
  const [code, setCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<AddResult | null>(null);
  const large = useCollapsingHeader(t("cart:title"));
  const LargeTitle = large.LargeTitle;

  const lines = cart.data ?? [];
  // Cart row IDs change on re-add, so an old choice never selects a new purchase.
  const [selected, setSelected] = useState<string[]>([]);
  const buyable = lines.filter((line) => line.sellable && !line.owned);
  const picked = buyable.filter((line) => selected.includes(line.id));
  const allPicked = picked.length > 0 && picked.length === buyable.length;
  const courseIds = selectedCourseIds(picked);
  const preview = useVoucherPreview(code, courseIds);

  const inCart = new Set(lines.map((l) => l.courseId));
  const wished = new Set((wishlist.data ?? []).map((w) => w.courseId));
  const strip = (wishlist.data ?? []).filter((w) => !inCart.has(w.courseId));
  let voucher: VoucherState = null;
  if (code && picked.length) {
    if (preview.isPending) voucher = { code, checking: true };
    else if (preview.isError) {
      voucher = { code, error: voucherWasAccepted(code) ? t("cart:voucher.errors.dropped", { code }) : t(`cart:${voucherErrorKey(preview.error)}`, { code }) };
    } else voucher = { code, discount: preview.data?.discountAmount ?? 0 };
  }
  const discount = voucher?.discount ?? 0;
  const { original, total } = totalsOf(picked, discount);
  const saved = original - total;
  const canProceed = picked.length > 0 && (!code || (preview.isSuccess && !preview.isFetching));

  function proceed() {
    if (!canProceed) return;
    router.push({ pathname: "/checkout", params: { courses: courseIds.join(","), ...(code ? { voucher: code } : {}) } });
  }

  const noticeBanner = notice && notice !== "added" ? (
    <Notice tone="bad">{notice === "owned" ? t("cart:toast.owned") : notice === "stopped" ? t("cart:toast.stopped") : t("cart:toast.failed")}</Notice>
  ) : null;

  const wishStrip = strip.length > 0 ? (
    <WishStrip
      items={strip.slice(0, 3)}
      count={strip.length}
      busy={actions.busy}
      onAdd={(courseId) => void actions.add(courseId).then(setNotice)}
      onUnwish={(item) => actions.unwishUndoable(item)}
    />
  ) : null;

  let body;
  if (cart.isPending) {
    body = (
      <View className="p-4">
        <ListSkeleton rows={3} />
      </View>
    );
  } else if (cart.isError) {
    body = (
      <View className="p-4">
        <EmptyState
          lucide={WifiOff}
          title={t("cart:error.title")}
          body={t("cart:error.text")}
          action={
            <View className="mt-2 gap-2">
              <Button variant="tactile" label={t("common:state.retry")} loading={cart.isFetching} onPress={() => void cart.refetch()} />
              <Button variant="secondary" label={t("cart:error.explore")} onPress={() => router.push("/courses")} />
            </View>
          }
        />
      </View>
    );
  } else if (lines.length === 0) {
    body = (
      <FlatList
        data={[]}
        renderItem={() => null}
        onScroll={large.onScroll}
        scrollEventThrottle={large.scrollEventThrottle}
        contentContainerClassName="gap-4 px-4 pb-10 pt-1"
        ListHeaderComponent={
          <View className="gap-4">
            <LargeTitle />
            <RNText className="font-sans-semibold text-sm text-fg-muted">{t("cart:none")}</RNText>
            {noticeBanner}
            <EmptyState
              lucide={ShoppingCart}
              title={t("cart:empty.title")}
              body={t("cart:empty.text")}
              action={<Button className="mt-2" variant="tactile" icon={Compass} label={t("cart:empty.explore")} onPress={() => router.push("/courses")} />}
            />
            {wishStrip}
          </View>
        }
      />
    );
  } else {
    body = (
      <>
        <FlatList
          data={lines}
          keyExtractor={(l) => l.courseId}
          onScroll={large.onScroll}
          scrollEventThrottle={large.scrollEventThrottle}
          contentContainerClassName="gap-3 px-4 pb-6 pt-1"
          ListHeaderComponent={
            <View className="gap-3 pb-1">
              <LargeTitle />
              <RNText className="font-sans-semibold text-sm text-fg-muted">
                <RNText className="font-sans-bold text-fg">{t("cart:count", { n: lines.length })}</RNText>
                {saved > 0 ? t("cart:saving", { amount: formatVnd(saved) }) : ""}
              </RNText>
              {buyable.length ? (
                <CartCheckbox
                  checked={allPicked}
                  label={t("cart:selectAll")}
                  text={t("cart:selectAll") + " · " + t("cart:selectedOf", { n: picked.length, total: buyable.length })}
                  onPress={() => setSelected(allPicked ? [] : buyable.map((line) => line.id))}
                />
              ) : null}
              {noticeBanner}
            </View>
          }
          renderItem={({ item }) => (
            // the swipe row's surface is square: the rounded wrapper clips it to the card
            <View className="overflow-hidden rounded-2xl">
              <SwipeRow
                leading={item.sellable && !item.owned ? [{ label: t("cart:line.wish"), icon: Heart, tone: "brand", onAction: () => actions.removeUndoable(item, true) }] : undefined}
                trailing={[{ label: t("cart:line.remove"), icon: Trash, tone: "danger", onAction: () => actions.removeUndoable(item) }]}
              >
                <CartLine
                  line={item}
                  selected={selected.includes(item.id)}
                  onSelect={() => setSelected((ids) => ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id])}
                  wished={wished.has(item.courseId)}
                  busy={actions.busy === `wish:${item.courseId}`}
                  onToggleWish={() => void actions.toggleWish(item.courseId, wished.has(item.courseId))}
                  onRemove={() => actions.removeUndoable(item)}
                />
              </SwipeRow>
            </View>
          )}
          ListFooterComponent={
            <View className="mt-3 gap-8">
              <Summary
                eyebrow={t("cart:summary.selectedEyebrow", { n: picked.length })}
                lines={picked}
                voucher={voucher}
                onApply={picked.length ? (next) => {
                  if (next === code) void preview.refetch();
                  else setCode(next);
                } : undefined}
                onClear={() => {
                  if (code) forgetVoucher(code);
                  setCode(null);
                }}
                action={!picked.length && buyable.length ? (
                  <RNText className="font-sans-semibold text-sm text-white">{t("cart:summary.pickOne")}</RNText>
                ) : null}
                title={t("cart:summary.title")}
              />
              {wishStrip}
            </View>
          }
        />
        <View className="flex-row items-center gap-3 border-t border-line bg-surface px-4 pt-2.5" style={{ paddingBottom: insets.bottom + 10 }}>
          <View>
            <RNText className="font-sans-semibold text-xs text-fg-muted">{t("cart:summary.totalShort")}</RNText>
            <RollingNumber value={total} format={formatVnd} className="font-sans-extrabold text-lg text-fg" />
          </View>
          <Button className="flex-1" variant="pop" size="lg" label={t("cart:summary.proceed")} iconRight={ArrowRight} disabled={!canProceed} onPress={proceed} />
        </View>
      </>
    );
  }

  // the large title belongs to the list: the loading and error states keep the plain bar title
  if (cart.isPending || cart.isError) {
    return (
      <Screen title={t("cart:title")} scroll={false}>
        {body}
      </Screen>
    );
  }
  return (
    <Screen scroll={false}>
      {large.header}
      {body}
    </Screen>
  );
}

/** Under the cart: up to three wished courses that are not in it, each one tap from the cart; a phone swipes through them. */
function WishStrip({ items, count, busy, onAdd, onUnwish }: { items: WishLine[]; count: number; busy: string | null; onAdd: (courseId: string) => void; onUnwish: (item: WishLine) => void }) {
  const { t } = useTranslation("cart");
  const { width } = useWindowDimensions();
  const card = Math.round(width * 0.8);
  return (
    <View className="gap-3">
      <View className="flex-row items-baseline gap-2.5">
        <RNText className="font-sans-extrabold text-xl text-fg">{t("wishlist.title")}</RNText>
        <RNText className="font-sans-semibold text-[13px] text-fg-subtle">{t("wishlist.meta", { n: count })}</RNText>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={card + 12} decelerationRate="fast" contentContainerClassName="gap-3 px-4 pb-2" className="-mx-4">
        {items.map((item) => {
          const title = item.title ?? t("line.untitled");
          const { price, was } = priceOf(item);
          return (
            <View key={item.courseId} className="gap-3 rounded-2xl bg-surface p-3" style={{ width: card }}>
              <View className="flex-row gap-3">
                <View className="w-[88px] self-start">
                  <CourseImage uri={item.course?.images?.[0]?.imageUrl} className="aspect-video w-full" rounded="rounded-[10px]" />
                </View>
                <View className="min-w-0 flex-1">
                  <RNText numberOfLines={2} className="font-sans-extrabold text-sm leading-[19px] text-fg">
                    {title}
                  </RNText>
                  <View className="mt-1 flex-row flex-wrap items-baseline gap-x-1.5">
                    <RNText className="font-sans-extrabold text-sm text-fg">{formatVnd(price)}</RNText>
                    {was ? <RNText className="font-sans-semibold text-xs text-fg-subtle line-through">{formatVnd(was)}</RNText> : null}
                  </View>
                </View>
              </View>
              <View className="flex-row gap-2">
                <Pressable
                  accessibilityRole="button"
                  disabled={busy === item.courseId}
                  onPress={() => onAdd(item.courseId)}
                  className={`h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-[11px] bg-brand-subtle active:opacity-80 ${busy === item.courseId ? "opacity-60" : ""}`}
                >
                  <ShoppingCart size={14} color={colors.brand} />
                  <RNText className="font-sans-extrabold text-[12.5px] text-brand">{t("wishlist.add")}</RNText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t("wishlist.unwish")}: ${title}`}
                  disabled={busy === `wish:${item.courseId}`}
                  onPress={() => onUnwish(item)}
                  className={`size-9 items-center justify-center rounded-[11px] border-[1.5px] border-line-strong ${busy === `wish:${item.courseId}` ? "opacity-60" : ""}`}
                >
                  <Heart size={14} color={PINK} fill={PINK} />
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
