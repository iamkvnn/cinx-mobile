import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, CircleX, Compass, Hourglass, House, Play, QrCode, Receipt, RefreshCw, ShoppingCart, WifiOff, SearchX } from "lucide-react-native";
import { Alert, Text as RNText, View } from "react-native";
import { useAuthStore } from "@/features/auth";
import { useCartActions } from "@/features/cart/cart-data";
import { formatDateTime, formatVnd, orderNumber } from "@/features/cart/format";
import { CourseImage } from "@/features/catalog/CourseImage";
import { Gradient } from "@/features/catalog/ink";
import { OrderApi } from "@/shared/api/endpoints/commerce-api";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { toApiError } from "@/shared/api/errors";
import type { CourseResponse, OrderResponse } from "@/shared/types";
import { Button, colors, EmptyState, ListSkeleton, Screen, Notice } from "@/shared/ui";
import { openPayment, type PaymentMethod } from "./api";
import { courseKeys, rootKeys } from "@/shared/query/keys";
import { CheckoutHeader } from "./CheckoutHeader";
import { PaymentMethods } from "./PaymentMethods";

const POLL_MS = 3000;
const POLL_FOR_MS = 60_000;

/**
 * The order, and the deep-link target `cinx://orders/{id}` the payment bridge page opens. What comes back
 * from the browser is only navigation: the status is always read from the server, polled while PENDING.
 */
export function OrderScreen() {
  const { t } = useTranslation(["cart", "mShop", "common"]);
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id: string; payFailed?: string; changed?: string }>();
  const orderId = params.id ?? "";
  const claims = useAuthStore((s) => s.claims);
  const actions = useCartActions();
  const since = useRef(0);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("vnpay");
  const [notice, setNotice] = useState<string | null>(null);
  const [linkFailed, setLinkFailed] = useState(params.payFailed === "1");

  const order = useQuery({
    queryKey: ["orders", orderId],
    queryFn: async ({ signal }) => (await OrderApi.getOrder(orderId, { signal })).data ?? null,
    enabled: Boolean(orderId),
    staleTime: 0,
    refetchOnMount: "always",
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    refetchInterval: (query) => (query.state.data?.status === "PENDING" && !stale ? POLL_MS : false),
  });
  const status = order.data?.status;
  useEffect(() => {
    if (!status) return;
    void queryClient.invalidateQueries({ queryKey: ["order-history"] });
    if (status === "PAID") {
      void queryClient.invalidateQueries({ queryKey: courseKeys.enrolledIds });
      void queryClient.invalidateQueries({ queryKey: rootKeys.myLearning });
      void queryClient.invalidateQueries({ queryKey: rootKeys.cart });
    }
  }, [orderId, status, queryClient]);

  const courses = useQuery({
    queryKey: ["orders", orderId, "courses"],
    queryFn: () => fetchCoursesById((order.data?.items ?? []).map((i) => i.courseId)),
    enabled: Boolean(order.data?.items.length),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (order.data?.status !== "PENDING" || stale) return;
    if (!since.current) since.current = Date.now();
    const timer = setTimeout(() => setStale(true), Math.max(0, POLL_FOR_MS - (Date.now() - since.current)));
    return () => clearTimeout(timer);
  }, [order.data?.status, stale]);

  function pollAgain() {
    since.current = 0;
    setStale(false);
    void order.refetch();
  }

  async function pay() {
    setBusy(true);
    setNotice(null);
    setLinkFailed(false);
    try {
      await openPayment(orderId, method);
      pollAgain();
    } catch (error) {
      const status = toApiError(error)?.status;
      const latest = await order.refetch();
      if (latest.data?.status === "PENDING") {
        if (status === 400 || status === 409) setNotice(t("cart:toast.payUnavailable"));
        else setLinkFailed(true);
      }
    } finally {
      setBusy(false);
    }
  }

  function askCancel(current: OrderResponse) {
    Alert.alert(
      t("cart:order.confirmTitle", { id: orderNumber(current.id) }),
      `${current.voucher ? t("cart:order.confirmVoucher", { code: current.voucher.code }) : ""}${t("cart:order.confirmText")}`,
      [
        { text: t("cart:order.keep"), style: "cancel" },
        { text: t("cart:order.cancel"), style: "destructive", onPress: () => void cancel(current) },
      ],
    );
  }

  async function cancel(current: OrderResponse) {
    setBusy(true);
    try {
      const updated = (await OrderApi.cancel(current.id)).data;
      if (updated) queryClient.setQueryData(["orders", orderId], updated);
    } catch (error) {
      if (toApiError(error)?.status === 400) await order.refetch();
      else setNotice(t("cart:toast.cancelFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function readd(current: OrderResponse) {
    setBusy(true);
    const skipped: string[] = [];
    for (const item of current.items) {
      if ((await actions.add(item.courseId, true)) !== "added") skipped.push(item.title);
    }
    await actions.refresh();
    setBusy(false);
    if (skipped.length) setNotice(t("cart:toast.readdSkipped", { titles: skipped.join(", ") }));
    router.replace("/cart");
  }

  // the paid receipt is finished with: leave it behind, so "back" from a lesson lands on home
  const goHome = () => router.dismissTo("/");
  function learn(courseId: string) {
    goHome();
    router.push({ pathname: "/learn/[courseId]", params: { courseId } });
  }

  const header = <CheckoutHeader step={order.data?.status === "PAID" ? 3 : 2} />;
  if (order.isPending) {
    return (
      <Screen top={header}>
        <ListSkeleton rows={3} />
      </Screen>
    );
  }
  if (order.isError || !order.data) {
    const missing = toApiError(order.error)?.status === 404 || (!order.isError && !order.data);
    return (
      <Screen top={header}>
        <EmptyState
          lucide={missing ? SearchX : WifiOff}
          title={missing ? t("cart:order.notFoundTitle") : t("cart:order.errorTitle")}
          body={missing ? t("cart:order.notFoundText") : t("cart:order.errorText")}
          action={
            missing ? (
              <Button variant="tactile" className="mt-2" label={t("cart:order.explore")} onPress={() => router.replace("/courses")} />
            ) : (
              <Button variant="tactile" icon={RefreshCw} className="mt-2" label={t("common:state.retry")} onPress={() => void order.refetch()} />
            )
          }
        />
      </Screen>
    );
  }

  const current = order.data;
  const images = courses.data ?? new Map<string, CourseResponse>();
  const name = claims?.name?.trim().split(/\s+/).pop() ?? "";
  const created = current.createdAt ?? current.paidAt;

  let band;
  if (current.status === "PAID") {
    band = (
      <View className="gap-2.5 overflow-hidden rounded-2xl p-5">
        <Gradient stops={[[0, "#5b3fd1"], [0.65, colors.ink], [1, colors.ink]]} from={[0, 0]} to={[1, 1]} />
        <View className="size-[58px] items-center justify-center rounded-[18px] bg-pop" style={{ borderBottomWidth: 5, borderBottomColor: colors.popDepth }}>
          <Check size={30} color={colors.onPop} />
        </View>
        <RNText className="font-sans-extrabold text-[11.5px] tracking-[0.7px] text-pop">{t("cart:order.paidEyebrow")}</RNText>
        <RNText className="font-sans-extrabold text-[30px] leading-[36px] tracking-[-0.6px] text-white">{name ? t("cart:order.paidTitle", { name }) : t("cart:order.paidTitleNoName")}</RNText>
        <RNText className="font-sans-semibold text-sm leading-[21px] text-white/80">{t("cart:order.paidText", { n: current.items.length })}</RNText>
        {current.items.map((item) => (
          <View key={item.courseId} className="gap-3 rounded-xl border border-white/10 bg-white/10 p-3">
            <View className="flex-row items-center gap-3.5">
              <View className="w-[72px]">
                <CourseImage uri={images.get(item.courseId)?.images?.[0]?.imageUrl} className="aspect-video w-full" rounded="rounded-[10px]" />
              </View>
              <View className="min-w-0 flex-1">
                <RNText numberOfLines={1} className="font-sans-extrabold text-[14.5px] text-white">
                  {item.title}
                </RNText>
                <RNText numberOfLines={1} className="mt-[3px] font-sans-semibold text-xs text-white/65">
                  {images.get(item.courseId)?.instructor?.name}
                </RNText>
              </View>
            </View>
            <Button
              variant="pop"
              icon={Play}
              label={t("cart:order.learn")}
              accessibilityLabel={t("cart:order.lessons", { title: item.title })}
              onPress={() => learn(item.courseId)}
            />
          </View>
        ))}
        <Button variant="secondary" icon={House} label={t("common:nav.home")} onPress={goHome} />
      </View>
    );
  } else if (current.status === "PENDING") {
    band = (
      <View className="gap-3.5 overflow-hidden rounded-2xl bg-surface p-5">
        <View className="absolute inset-x-0 top-0 h-1 bg-warn" />
        <View className="size-[58px] items-center justify-center rounded-[18px] bg-[#fef3c7]">
          <Hourglass size={28} color={colors.warn} />
        </View>
        <RNText className="font-sans-extrabold text-[11.5px] tracking-[0.7px] text-warn-strong">{t("cart:order.pendingEyebrow")}</RNText>
        <RNText className="font-sans-extrabold text-[28px] leading-[34px] tracking-[-0.5px] text-fg">{t("cart:order.pendingTitle")}</RNText>
        <RNText className="font-sans-semibold text-sm leading-[21px] text-fg-muted">{t("cart:order.pendingText", { n: current.items.length })}</RNText>
        <OrderSteps />
        <PaymentMethods value={method} onChange={setMethod} />
        <View className="flex-row gap-2.5">
          <Button className="flex-1" variant="pop" size="lg" icon={QrCode} label={t("cart:order.pay")} loading={busy} onPress={() => void pay()} />
          <Button className="flex-1" variant="secondary" size="lg" label={t("cart:order.cancel")} disabled={busy} onPress={() => askCancel(current)} />
        </View>
        {stale ? (
          <View className="flex-row flex-wrap items-center gap-2">
            <RNText className="font-sans-semibold text-[12.5px] text-fg-subtle">{t("cart:order.stopped")}</RNText>
            <RNText accessibilityRole="button" onPress={pollAgain} className="font-sans-extrabold text-[12.5px] text-brand">
              {t("cart:order.refresh")}
            </RNText>
          </View>
        ) : (
          <View className="flex-row items-center gap-2">
            <RefreshCw size={15} color={colors.fgSubtle} />
            <RNText className="flex-1 font-sans-semibold text-[12.5px] text-fg-subtle">{t("cart:order.polling")}</RNText>
          </View>
        )}
      </View>
    );
  } else {
    band = (
      <View className="gap-3 rounded-2xl bg-surface p-5">
        <View className="size-[58px] items-center justify-center rounded-[18px] bg-soft">
          <CircleX size={28} color={colors.fgMuted} />
        </View>
        <RNText className="font-sans-extrabold text-[28px] leading-[34px] text-fg">{t("cart:order.cancelledTitle")}</RNText>
        <RNText className="font-sans-semibold text-sm leading-[21px] text-fg-muted">
          {current.cancelledAt ? t("cart:order.cancelledText", { time: formatDateTime(current.cancelledAt) }) : t("cart:order.cancelledTextNoTime")}
        </RNText>
        <View className="gap-2.5">
          <Button variant="tactile" size="lg" icon={ShoppingCart} label={t("cart:order.readd")} loading={busy} onPress={() => void readd(current)} />
          <Button variant="secondary" size="lg" icon={Compass} label={t("cart:order.explore")} onPress={() => router.replace("/courses")} />
        </View>
      </View>
    );
  }

  const stamp =
    current.status === "PAID"
      ? { color: colors.okStrong, text: t("cart:order.statusPaid") }
      : current.status === "PENDING"
        ? { color: colors.warn, text: t("cart:order.statusPending") }
        : { color: colors.fgSubtle, text: t("cart:order.statusCancelled") };

  return (
    <Screen top={header}>
      {current.status === "PENDING" && params.changed === "1" ? <Notice tone="bad">{t("mShop:cart.changed")}</Notice> : null}
      {current.status === "PENDING" && linkFailed && order.isFetchedAfterMount ? <Notice tone="bad">{t("cart:toast.payFailed")}</Notice> : null}
      {current.status !== "PAID" && notice ? <Notice tone="bad">{notice}</Notice> : null}
      {band}
      <View className="gap-2.5 rounded-2xl bg-surface p-5">
        <View className="mb-1 flex-row items-center gap-2">
          <Receipt size={18} color={colors.brand} />
          <RNText className="font-sans-extrabold text-base text-fg">{t("cart:order.receipt")}</RNText>
          <View className="ml-auto rounded-lg border-2 px-2 py-0.5" style={{ borderColor: stamp.color, transform: [{ rotate: "-6deg" }], opacity: 0.85 }}>
            <RNText className="font-sans-extrabold text-xs uppercase tracking-[0.5px]" style={{ color: stamp.color }}>
              {stamp.text}
            </RNText>
          </View>
        </View>
        <ReceiptRow label={t("cart:order.id")} value={orderNumber(current.id)} />
        {created ? <ReceiptRow label={t("cart:order.created")} value={formatDateTime(created)} /> : null}
        <View className="my-1 border-t border-dashed border-line-strong" />
        {current.items.map((item) => (
          <ReceiptRow key={item.courseId} label={item.title} value={formatVnd(item.price)} />
        ))}
        <View className="my-1 border-t-2 border-dashed border-line" />
        {current.voucher && current.discountAmount > 0 ? <ReceiptRow label={t("cart:order.voucher", { code: current.voucher.code })} value={`−${formatVnd(current.discountAmount)}`} /> : null}
        <View className="flex-row items-center justify-between gap-2.5">
          <RNText className="font-sans-semibold text-[15px] text-fg">{t("cart:order.total")}</RNText>
          <RNText className="font-sans-extrabold text-[26px] tracking-[-0.5px] text-fg">{formatVnd(current.totalAmount)}</RNText>
        </View>
      </View>
    </Screen>
  );
}

/** Where a pending order stands: placed (done), payment (now), learning (next). A phone has room for the current label only. */
function OrderSteps() {
  const { t } = useTranslation("cart");
  const steps = [
    { label: t("order.stepPlaced"), state: "done" },
    { label: t("order.stepPay"), state: "now" },
    { label: t("order.stepLearn"), state: "next" },
  ] as const;
  return (
    <View accessibilityLabel={t("order.stepsLabel")} className="flex-row items-center gap-2">
      {steps.map((step, i) => (
        <View key={step.label} className={`min-w-0 flex-row items-center gap-2 ${i > 0 ? "flex-1" : ""}`}>
          {i > 0 ? <View className={`h-0.5 min-w-4 flex-1 rounded-full ${step.state === "next" ? "bg-line" : "bg-warn"}`} /> : null}
          <View className={`size-6 items-center justify-center rounded-full ${step.state === "done" ? "bg-ok-strong" : step.state === "now" ? "bg-warn-strong" : "bg-soft"}`}>
            {step.state === "done" ? <Check size={14} color={colors.white} /> : <RNText className={`font-sans-bold text-xs ${step.state === "now" ? "text-white" : "text-fg-subtle"}`}>{i + 1}</RNText>}
          </View>
          {step.state === "now" ? <RNText className="font-sans-bold text-sm text-fg">{step.label}</RNText> : null}
        </View>
      ))}
    </View>
  );
}

function ReceiptRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-2.5">
      <RNText className="min-w-0 flex-1 font-sans-semibold text-[13px] leading-[18px] text-fg-muted">{label}</RNText>
      <RNText className="text-right font-sans-bold text-[13px] text-fg">{value}</RNText>
    </View>
  );
}
