import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeftRight, Check, CircleX, GraduationCap, Sparkles, WifiOff, Zap, type LucideIcon } from "lucide-react-native";
import { formatDate, formatNumber } from "@/features/cart/format";
import { toApiError } from "@/shared/api/errors";
import type { PublishedPlan } from "@/shared/types";
import { Button, colors, EmptyState, ListGroup, ListItem, Screen, Skeleton, Notice } from "@/shared/ui";
import { useMySubscription, usePlans, useSubscriptionCommands, useUsage } from "./api";
import { confirmDialog } from "./confirm";
import { MyPlanCard } from "./MyPlanCard";
import { creditsOf, featureOf, FEATURE_LABEL, featureKeys, holdsPlan, isFree, planLocale } from "./plans-model";

const FEATURE_ICON: Record<string, LucideIcon> = {
  "learning.subscription-catalog.access": GraduationCap,
  "recommendation.agent.advanced": Sparkles,
  "assistant.credits": Zap,
};

/** "Gói của tôi": the plan hero with this period's credits, then change plan, the plan's limits, and cancel. */
export function MyPlanScreen() {
  const { t, i18n } = useTranslation(["plans", "common", "mEngage"]);
  const router = useRouter();
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const plans = usePlans(planLocale(i18n.language));
  const subscription = useMySubscription(true, false);
  const commands = useSubscriptionCommands();
  const current = holdsPlan(subscription.data) ? subscription.data : null;
  const plan = current ? plans.data?.find((p) => p.code === current.planCode) : undefined;
  const usage = useUsage(Boolean(current));

  const failed = (error: unknown) =>
    setNotice({ tone: "bad", text: toApiError(error)?.code === "PLAN_OR_PRICE_UNAVAILABLE" ? t("plans:error.billingClosed") : t("plans:error.action") });

  async function askCancel() {
    if (!current) return;
    const date = formatDate(current.currentPeriodEnd);
    const ok = await confirmDialog({
      title: t("plans:dialog.cancelTitle", { name: plan?.name ?? current.planCode }),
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

  async function resume() {
    try {
      await commands.resume.mutateAsync();
      setNotice({ tone: "ok", text: t("plans:toast.resumed") });
    } catch (error) {
      failed(error);
    }
  }

  const title = t("common:nav.myPlan");
  if (subscription.isPending) {
    return (
      <Screen largeTitle title={title}>
        <Skeleton className="h-52 rounded-xl" />
      </Screen>
    );
  }
  if (subscription.isError) {
    return (
      <Screen largeTitle title={title}>
        <EmptyState lucide={WifiOff} title={t("plans:mine.loadError")} action={<Button variant="tactile" className="mt-2" label={t("plans:error.retry")} onPress={() => void subscription.refetch()} />} />
      </Screen>
    );
  }

  const end = formatDate(current?.currentPeriodEnd);
  const paid = Boolean(current) && Boolean(end) && !(plan && isFree(plan));
  const ending = Boolean(current?.cancelAtPeriodEnd);

  return (
    <Screen largeTitle title={title}>
      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
      <MyPlanCard subscription={current} plan={plan} usage={usage.data} pending={false} busy={commands.busy} onResume={() => void resume()} />
      {paid ? (
        <ListGroup>
          <ListItem icon={ArrowLeftRight} label={t("mEngage:plans.change")} onPress={() => router.push("/plans")} />
        </ListGroup>
      ) : null}
      {plan ? <Limits plan={plan} /> : null}
      {paid && !ending ? (
        <ListGroup>
          <ListItem icon={CircleX} danger chevron={false} label={t("plans:action.cancelPlan")} onPress={commands.busy ? undefined : () => void askCancel()} />
        </ListGroup>
      ) : null}
    </Screen>
  );
}

/** What the plan gives, one row per labelled feature: the credit quota as a number, the others as a tick or "Không". */
function Limits({ plan }: { plan: PublishedPlan }) {
  const { t } = useTranslation(["plans", "mEngage"]);
  const keys = featureKeys(plan);
  if (keys.length === 0) return null;
  return (
    <ListGroup title={t("mEngage:plans.limits")}>
      {keys.map((key) => {
        const feature = featureOf(plan, key);
        const label = t(`plans:features.${FEATURE_LABEL[key]}`);
        const icon = FEATURE_ICON[key];
        if (key === "assistant.credits") {
          const credits = creditsOf(plan);
          return <ListItem key={key} icon={icon} label={label} detail={credits ? (credits.quotaUnlimited ? t("plans:table.unlimited") : formatNumber(credits.quotaLimit ?? 0)) : t("plans:table.no")} />;
        }
        return feature?.enabled ? (
          <ListItem key={key} icon={icon} label={label} trailing={<Check size={18} color={colors.ok} strokeWidth={2.5} />} />
        ) : (
          <ListItem key={key} icon={icon} label={label} detail={t("plans:table.no")} />
        );
      })}
    </ListGroup>
  );
}
