import { useQueryClient } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CircleAlert, Lock, ShieldCheck, WifiOff } from "lucide-react-native";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { selectedCourseIds, checkoutKey, clearCheckoutKey, isVoucherError, priceOf, titleOf, useCartLines, useVoucherPreview, voucherErrorKey } from "@/features/cart/cart-data";
import { formatVnd } from "@/features/cart/format";
import { Foot, Summary, totalsOf } from "@/features/cart/Summary";
import { CourseImage } from "@/features/catalog/CourseImage";
import { useAuthStore } from "@/features/auth";
import { OrderApi } from "@/shared/api/endpoints/commerce-api";
import { toApiError } from "@/shared/api/errors";
import { Button, colors, EmptyState, ListSkeleton, Screen } from "@/shared/ui";
import { openPayment, type PaymentMethod } from "./api";
import { CheckoutHeader } from "./CheckoutHeader";
import { PaymentMethods } from "./PaymentMethods";
import { rootKeys } from "@/shared/query/keys";

/** Checkout: review the buyer, pick a gateway, place the order, then pay in the system browser. */
export function CheckoutScreen() {
  const { t } = useTranslation(["cart", "mShop"]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ courses?: string; voucher?: string }>();
  const code = params.voucher?.trim().toUpperCase() || null;
  const claims = useAuthStore((s) => s.claims);
  const cart = useCartLines({ refreshOnOpen: true });
  const requested = new Set(params.courses?.split(",").map((id) => id.trim()).filter(Boolean) ?? []);
  const lines = (cart.data ?? []).filter((line) => requested.has(line.courseId));
  const courseIds = selectedCourseIds(lines);
  const validSelection = requested.size > 0 && lines.length === requested.size && lines.every((line) => line.sellable && !line.owned);
  const preview = useVoucherPreview(validSelection ? code : null, courseIds);
  const signature = JSON.stringify([claims?.sub, code, lines.map((line) => line.id).sort()]);
  const submitting = useRef(false);
  const [method, setMethod] = useState<PaymentMethod>("vnpay");
  const [placing, setPlacing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const discount = code && preview.data ? preview.data.discountAmount : 0;
  const { total } = totalsOf(lines, discount);
  const ready = validSelection && !cart.isError && !cart.isFetching && (!code || (preview.isSuccess && !preview.isFetching));

  async function place() {
    if (!ready || submitting.current) return;
    submitting.current = true;
    setPlacing(true);
    setError(null);
    try {
      const order = (await OrderApi.checkout({ courseIds, ...(code ? { voucherCode: code } : {}) }, checkoutKey(signature))).data;
      if (!order) throw new Error("Missing order");
      clearCheckoutKey(signature);
      setLeaving(true);
      queryClient.setQueryData(["orders", order.id], order);
      void queryClient.invalidateQueries({ queryKey: rootKeys.cart });
      void queryClient.invalidateQueries({ queryKey: ["order-history"] });

      // A full discount settles at checkout. A changed price must be reviewed before payment.
      let payFailed = false;
      const changed = order.totalAmount !== total;
      if (order.status === "PENDING" && !changed && total > 0) {
        try {
          await openPayment(order.id, method);
        } catch {
          payFailed = true;
        }
      }
      router.replace({
        pathname: "/orders/[id]",
        params: { id: order.id, ...(payFailed ? { payFailed: "1" } : {}), ...(changed ? { changed: "1" } : {}) },
      });
    } catch (failure) {
      submitting.current = false;
      const apiError = toApiError(failure);
      if (!apiError) {
        // network: keep the key, so pressing again replays the same checkout instead of creating a second order
        setError(t("cart:checkout.errors.other"));
      } else if (apiError.code === "COURSE_UNAVAILABLE_FOR_PURCHASE" || apiError.code === "COURSE_ALREADY_OWNED") {
        clearCheckoutKey(signature);
        setError(t(`cart:checkout.errors.${apiError.code}`));
      } else if (isVoucherError(failure) || apiError.status === 404) {
        clearCheckoutKey(signature);
        setError(t("cart:checkout.errors.voucher", { message: t(`cart:${voucherErrorKey(failure)}`, { code: code ?? "" }) }));
      } else {
        setError(t("cart:checkout.errors.other"));
      }
    } finally {
      setPlacing(false);
    }
  }

  if (leaving || cart.isPending || (!validSelection && cart.isFetching) || (validSelection && code && preview.isPending)) {
    return (
      <Screen top={<CheckoutHeader step={2} />}>
        <ListSkeleton rows={3} />
      </Screen>
    );
  }
  if (cart.isError) {
    return (
      <Screen top={<CheckoutHeader step={2} />}>
        <EmptyState
          lucide={WifiOff}
          title={t("cart:error.title")}
          body={t("cart:error.text")}
          action={<Button variant="tactile" className="mt-2" label={t("common:state.retry")} loading={cart.isFetching} onPress={() => void cart.refetch()} />}
        />
      </Screen>
    );
  }
  if (!validSelection || (code && preview.isError)) return <Redirect href="/cart" />;

  return (
    <Screen top={<CheckoutHeader step={2} />} scroll={false}>
      <ScrollView contentContainerClassName="px-4 pb-8 pt-5">
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/cart"))} className="mb-3.5 min-h-6 flex-row items-center gap-1.5 self-start">
          <ArrowLeft size={15} color={colors.brand} />
          <RNText className="font-sans-extrabold text-[13.5px] text-brand">{t("cart:checkout.back")}</RNText>
        </Pressable>
        <RNText className="font-sans-extrabold text-[30px] leading-[36px] tracking-[-0.6px] text-fg">{t("cart:checkout.title")}</RNText>
        <RNText className="mt-1.5 font-sans-semibold text-sm leading-[20px] text-fg-muted">{t("cart:checkout.sub")}</RNText>

        <View className="mt-[22px] gap-3">
          <Block n={1} title={t("cart:checkout.learner")}>
            <View className="gap-2.5">
              <Field label={t("cart:checkout.name")} value={claims?.name ?? "—"} />
              <Field label={t("cart:checkout.email")} value={claims?.email ?? "—"} />
            </View>
          </Block>
          {total > 0 ? (
            <Block n={2} title={t("cart:checkout.method")}>
              <PaymentMethods value={method} onChange={setMethod} />
            </Block>
          ) : null}
          <Block n={total > 0 ? 3 : 2} title={t("cart:checkout.courses", { n: lines.length })}>
            {lines.map((line) => (
              <View key={line.courseId} className="flex-row items-center gap-3">
                <View className="w-[72px]">
                  <CourseImage uri={line.course?.images?.[0]?.imageUrl} className="aspect-video w-full" rounded="rounded-[9px]" />
                </View>
                <View className="min-w-0 flex-1">
                  <RNText numberOfLines={1} className="font-sans-extrabold text-[13.5px] text-fg">
                    {titleOf(line, t("cart:line.untitled"))}
                  </RNText>
                  <RNText numberOfLines={1} className="font-sans-semibold text-[12.5px] text-fg-muted">
                    {line.course?.instructor?.name}
                  </RNText>
                </View>
                <RNText className="font-sans-extrabold text-sm text-fg">{formatVnd(priceOf(line).price)}</RNText>
              </View>
            ))}
          </Block>
          <View className="mt-1">
            <Summary
              eyebrow={t("cart:count", { n: lines.length })}
              lines={lines}
              voucher={code && preview.data ? { code, discount } : null}
              title={t("cart:checkout.order")}
              footnote={<Foot icon={<ShieldCheck size={15} color={colors.pop} />} text={t("cart:checkout.terms")} />}
              action={
                error ? (
                  <View accessibilityRole="alert" className="flex-row gap-2.5 rounded-[14px] border border-[#fecaca] bg-bad-subtle p-3">
                    <CircleAlert size={17} color="#991b1b" />
                    <View className="min-w-0 flex-1">
                      <RNText className="font-sans-extrabold text-[12.5px] leading-[18px] text-[#991b1b]">{t("cart:checkout.errorTitle")}</RNText>
                      <RNText className="font-sans-bold text-[12.5px] leading-[18px] text-[#991b1b]">{error}</RNText>
                    </View>
                  </View>
                ) : null
              }
            />
          </View>
        </View>
      </ScrollView>
      <View className="border-t border-line bg-surface px-4 pt-2.5" style={{ paddingBottom: insets.bottom + 10 }}>
        <Button
          variant="pop"
          size="lg"
          icon={Lock}
          label={placing ? t("cart:checkout.placing") : t("cart:checkout.place", { total: formatVnd(total) })}
          disabled={!ready || placing}
          loading={placing}
          onPress={() => void place()}
        />
      </View>
    </Screen>
  );
}

/** A numbered checkout block: a number in a brand disc, a title, then its content. */
function Block({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <View className="gap-3.5 rounded-2xl bg-surface p-5">
      <View className="flex-row items-center gap-2.5">
        <View className="size-[26px] items-center justify-center rounded-full bg-brand">
          <RNText className="font-sans-extrabold text-[13px] text-white">{n}</RNText>
        </View>
        <RNText className="flex-1 font-sans-extrabold text-[17px] text-fg">{title}</RNText>
      </View>
      {children}
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View className="rounded-[14px] bg-soft px-3.5 py-3">
      <RNText className="font-sans-semibold text-xs text-fg-subtle">{label}</RNText>
      <RNText numberOfLines={1} className="mt-1 font-sans-bold text-sm text-fg">
        {value}
      </RNText>
    </View>
  );
}
