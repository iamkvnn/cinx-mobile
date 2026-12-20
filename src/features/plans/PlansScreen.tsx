import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Award, Check, Columns3, Sparkles, WifiOff } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDate, formatVnd } from "@/features/cart/format";
import { toApiError } from "@/shared/api/errors";
import type { PublishedPlan } from "@/shared/types";
import { Button, EmptyState, ListGroup, ListItem, ListSkeleton, Screen, Segmented, Sheet, Text, Notice } from "@/shared/ui";
import { useMySubscription, usePlans, useSubscriptionCommands } from "./api";
import { confirmDialog } from "./confirm";
import { PlanCompare } from "./PlanCompare";
import { PlanPager } from "./PlanPager";
import {
  actionIn,
  hasYearly,
  holdsPlan,
  isFree,
  offerFor,
  planLocale,
  priceOf,
  recommendedOf,
  savingPercent,
  tiersOf,
  type ActionContext,
  type Cycle,
  type PlanAction,
} from "./plans-model";

/** How long the screen waits for the provider to confirm a payment before offering a manual refresh. */
const CONFIRM_FOR_MS = 60_000;

const now = () => Date.now();

/** Subscription plans: pick a cycle and a plan; a paid plan opens the payment page in the system browser. */
export function PlansScreen() {
  const { t, i18n } = useTranslation(["plans", "mShop", "common", "mEngage"]);
  const router = useRouter();
  const [cycle, setCycle] = useState<Cycle>("month");
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [waiting, setWaiting] = useState<{ target: string; at: number } | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const [compare, setCompare] = useState(false);

  const plans = usePlans(planLocale(i18n.language));
  const polling = Boolean(waiting) && !timedOut;
  const subscription = useMySubscription(true, polling, waiting?.target);
  const commands = useSubscriptionCommands();

  const allPlans = useMemo(() => plans.data ?? [], [plans.data]);
  // cheapest first, so the free plan leads whatever order the server lists them in
  const shown = useMemo(
    () => allPlans.filter((plan) => plan.productLine === "LEARNING").sort((a, b) => (priceOf(a, "month") ?? 0) - (priceOf(b, "month") ?? 0)),
    [allPlans],
  );
  const current = holdsPlan(subscription.data) ? subscription.data : null;
  const currentPlan = current ? allPlans.find((plan) => plan.code === current.planCode) : undefined;
  const confirmed = Boolean(waiting && subscription.data?.planCode === waiting.target);
  const waitingNow = polling && !confirmed;
  const billingOff = allPlans.some((plan) => !isFree(plan) && !plan.purchasable);

  useEffect(() => {
    if (!polling || !waiting) return;
    const timer = setTimeout(() => setTimedOut(true), Math.max(0, CONFIRM_FOR_MS - (Date.now() - waiting.at)));
    return () => clearTimeout(timer);
  }, [polling, waiting]);

  const failed = (error: unknown) =>
    setNotice({ tone: "bad", text: toApiError(error)?.code === "PLAN_OR_PRICE_UNAVAILABLE" ? t("plans:error.billingClosed") : t("plans:error.action") });

  function waitForPayment(target: PublishedPlan) {
    setTimedOut(false);
    setWaiting({ target: target.code, at: now() });
  }

  async function askCancel() {
    if (!current) return;
    const name = currentPlan?.name ?? current.planCode;
    const date = formatDate(current.currentPeriodEnd);
    const ok = await confirmDialog({
      title: t("plans:dialog.cancelTitle", { name }),
      message: t("plans:dialog.cancelText", { date }),
      confirmText: t("plans:dialog.cancelConfirm"),
      cancelText: t("plans:dialog.cancelKeep"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await commands.cancel.mutateAsync();
      setNotice({ tone: "ok", text: t("plans:toast.cancelled", { date }) });
    } catch (error) {
      failed(error);
    }
  }

  async function onAction(plan: PublishedPlan, action: PlanAction) {
    setNotice(null);
    setWaiting(null);
    if (action === "cancel") return askCancel();
    const offer = offerFor(plan, cycle);
    if (!offer) return;
    const per = cycle === "year" ? t("plans:cycle.perYear") : t("plans:cycle.perMonth");
    const price = formatVnd(priceOf(plan, cycle) ?? 0);

    if (action === "downgrade") {
      const ok = await confirmDialog({
        title: t("plans:dialog.downgradeTitle", { name: plan.name }),
        message: t("plans:dialog.downgradeText", { from: currentPlan?.name ?? current?.planCode ?? "", date: formatDate(current?.currentPeriodEnd), to: plan.name, price, per }),
        confirmText: t("plans:dialog.downgradeConfirm"),
        cancelText: t("plans:dialog.downgradeKeep", { name: currentPlan?.name ?? "" }),
      });
      if (!ok) return;
      try {
        await commands.change.mutateAsync(offer.offerId);
        setNotice({ tone: "ok", text: t("plans:toast.changed") });
      } catch (error) {
        failed(error);
      }
      return;
    }

    // upgrade, choose, switch: a free target needs no payment; a paid one is a checkout, or a provider-side change from a paid plan
    const free = isFree(plan);
    const ok = await confirmDialog({
      title: free ? t("plans:dialog.switchTitle", { name: plan.name }) : t("plans:dialog.upgradeTitle", { name: plan.name }),
      message: free ? t("plans:dialog.switchText") : t("plans:dialog.upgradeText", { price, per }),
      confirmText: free ? t("plans:dialog.switchConfirm") : t("plans:dialog.upgradeConfirm"),
      cancelText: t("plans:dialog.dismiss"),
    });
    if (!ok) return;
    try {
      if (current && currentPlan && !isFree(currentPlan) && !free) {
        await commands.change.mutateAsync(offer.offerId);
        waitForPayment(plan);
        return;
      }
      const session = await commands.checkout.mutateAsync(offer.offerId);
      if (session?.checkoutUrl) {
        // the return page is a web page: whatever way the browser closes, the subscription is read from the server
        await WebBrowser.openAuthSessionAsync(session.checkoutUrl, "cinx://plans");
        waitForPayment(plan);
        return;
      }
      await commands.refresh();
      setNotice({ tone: "ok", text: t("plans:toast.changed") });
    } catch (error) {
      failed(error);
    }
  }

  const insets = useSafeAreaInsets();

  if (plans.isPending || plans.isError || shown.length === 0) {
    return (
      <Screen title={t("plans:title")}>
        {plans.isPending ? (
          <ListSkeleton rows={3} />
        ) : plans.isError ? (
          <EmptyState
            lucide={WifiOff}
            title={t("plans:error.loadTitle")}
            body={t("plans:error.loadText")}
            action={<Button variant="tactile" className="mt-2" label={t("plans:error.retry")} onPress={() => void plans.refetch()} />}
          />
        ) : (
          <EmptyState lucide={Sparkles} title={t("plans:empty.title")} body={t("plans:empty.text")} />
        )}
      </Screen>
    );
  }

  const ctx: ActionContext = { current, currentPlan, pending: waitingNow, busy: commands.busy };
  const featured = recommendedOf(shown);
  const ending = current?.cancelAtPeriodEnd;
  const grace = current && (current.billingStatus === "GRACE" || current.billingStatus === "PAST_DUE");
  const holdName = currentPlan?.name ?? current?.planCode ?? "";
  const tiers = tiersOf(shown, featured);
  const start = Math.max(0, shown.findIndex((plan) => plan.code === featured));
  const page = Math.min(index ?? start, shown.length - 1);
  const plan = shown[page];
  const action = actionIn(plan, cycle, ctx);
  const inert = action === "current" || action === "pending" || action === "busy" || action === "closed";
  const label =
    action === "upgrade"
      ? t("mEngage:plans.upgradeTo", { name: plan.name })
      : t(`plans:action.${action}`, { name: currentPlan?.name ?? "" });

  return (
    <Screen scroll={false} title={t("plans:title")}>
      <ScrollView contentContainerClassName="gap-4 pb-4 pt-3">
        <View className="gap-4 px-4">
          {hasYearly(shown) ? (
            <Segmented
              accessibilityLabel={t("plans:cycle.label")}
              value={cycle}
              onChange={setCycle}
              options={[
                { value: "month", label: t("plans:cycle.month") },
                { value: "year", label: savingPercent(shown) > 0 ? t("mEngage:plans.yearTab", { pct: t("plans:cycle.savePct", { p: savingPercent(shown) }) }) : t("plans:cycle.year") },
              ]}
            />
          ) : null}

          {confirmed && waiting ? (
            <Notice tone="ok">{t("plans:toast.upgraded", { name: allPlans.find((p) => p.code === waiting.target)?.name ?? waiting.target })}</Notice>
          ) : null}
          {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
          {waitingNow ? <Notice>{t("plans:banner.pending")}</Notice> : null}
          {waiting && timedOut && !confirmed ? (
            <Notice
              tone="warn"
              action={
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    setTimedOut(false);
                    setWaiting({ target: waiting.target, at: Date.now() });
                    void subscription.refetch();
                  }}
                  className="min-h-11 justify-center"
                >
                  <Text className="font-sans-bold text-brand">{t("plans:banner.refresh")}</Text>
                </Pressable>
              }
            >
              {t("plans:banner.timeout")}
            </Notice>
          ) : null}
          {billingOff ? <Notice>{t("plans:banner.billingOff")}</Notice> : null}
          {ending ? (
            <Notice
              tone="warn"
              action={
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => void commands.resume.mutateAsync().then(() => setNotice({ tone: "ok", text: t("plans:toast.resumed") }), failed)}
                  className="min-h-11 justify-center"
                >
                  <Text className="font-sans-bold text-brand">{t("plans:action.resume")}</Text>
                </Pressable>
              }
            >
              {t("plans:banner.ending", { name: holdName, date: formatDate(current?.currentPeriodEnd) })}
            </Notice>
          ) : null}
          {grace ? <Notice tone="warn">{t("plans:banner.grace", { name: holdName })}</Notice> : null}
        </View>

        <PlanPager plans={shown} tiers={tiers} cycle={cycle} heldCode={current?.planCode} initial={start} index={page} onIndex={setIndex} />

        <View className="px-4">
          <ListGroup footer={t("plans:note")}>
            <ListItem icon={Columns3} label={t("mEngage:plans.compare")} onPress={() => setCompare(true)} />
            <ListItem icon={Award} label={t("plans:mine.labelLearner")} detail={current ? holdName : t("plans:mine.noneTitle")} onPress={() => router.push("/my-plan")} />
          </ListGroup>
        </View>
      </ScrollView>

      <View className="border-t border-line bg-surface px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <Button
          size="lg"
          variant={action === "upgrade" || action === "choose" || action === "switch" ? "tactile" : "secondary"}
          icon={action === "current" ? Check : undefined}
          label={action === "pending" ? t("plans:action.pending") : label}
          loading={action === "pending" || action === "busy"}
          disabled={inert}
          onPress={() => void onAction(plan, action)}
        />
      </View>

      <Sheet open={compare} onClose={() => setCompare(false)} title={t("mEngage:plans.compare")} detents={["full"]}>
        <ScrollView>
          <PlanCompare plans={shown} cycle={cycle} ctx={ctx} featured={featured} />
        </ScrollView>
      </Sheet>
    </Screen>
  );
}
