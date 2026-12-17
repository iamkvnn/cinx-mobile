import type { PlanFeature, PlanOffer, PublishedPlan, SubscriptionResponse } from "@/shared/types";
import { localeOf } from "@/shared/i18n";

export type Cycle = "month" | "year";

const INTERVAL: Record<Cycle, string> = { month: "MONTH", year: "YEAR" };

export function isFree(plan: PublishedPlan) {
  return !plan.offers.some((o) => (o.amount ?? 0) > 0);
}

/** The offer of a cycle; a free plan has one offer without a price, which stands for every cycle. */
export function offerFor(plan: PublishedPlan, cycle: Cycle): PlanOffer | undefined {
  return plan.offers.find((o) => o.billingInterval === INTERVAL[cycle] && (o.intervalCount ?? 1) === 1) ?? (isFree(plan) ? plan.offers[0] : undefined);
}

/** Price of a cycle in VND; 0 for a free plan, null when the plan has no offer for that cycle. */
export function priceOf(plan: PublishedPlan, cycle: Cycle): number | null {
  if (isFree(plan)) return 0;
  return offerFor(plan, cycle)?.amount ?? null;
}

/** The yearly price spread over twelve months. */
export function perMonth(plan: PublishedPlan): number | null {
  const year = priceOf(plan, "year");
  return year ? Math.round(year / 12) : null;
}

/** What paying yearly saves against twelve monthly payments (0 when either price is missing). */
export function yearlySaving(plan: PublishedPlan): number {
  const month = priceOf(plan, "month");
  const year = priceOf(plan, "year");
  return month && year ? Math.max(0, month * 12 - year) : 0;
}

/** The largest yearly saving against twelve monthly payments, in whole percent. */
export function savingPercent(plans: PublishedPlan[]): number {
  return Math.max(0, ...plans.map((plan) => {
    const month = priceOf(plan, "month");
    return month ? Math.round((yearlySaving(plan) / (month * 12)) * 100) : 0;
  }));
}

/** True when a paid plan has a yearly offer (the cycle switch is hidden otherwise). */
export function hasYearly(plans: PublishedPlan[]) {
  return plans.some((plan) => offerFor(plan, "year") && !isFree(plan));
}

/** Subscription states in which the user holds no usable plan: the page shows "Chưa có gói". */
export function holdsPlan(subscription: SubscriptionResponse | null | undefined): subscription is SubscriptionResponse {
  return Boolean(subscription) && subscription!.billingStatus !== "ENDED" && subscription!.billingStatus !== "INELIGIBLE";
}

export type PlanAction = "current" | "pending" | "busy" | "closed" | "choose" | "switch" | "upgrade" | "downgrade" | "cancel";

export interface ActionContext {
  /** The subscription in force, or null for none, ended or ineligible. */
  current: SubscriptionResponse | null;
  currentPlan?: PublishedPlan;
  /** A payment is being confirmed: every action waits. */
  pending: boolean;
  /** A command is in flight: every action waits. */
  busy: boolean;
}

/** What a plan's button does. Going down to a free plan is a cancellation: the backend has no change-to-free command. */
export function actionFor(plan: PublishedPlan, ctx: ActionContext): PlanAction {
  if (ctx.current && ctx.current.planCode === plan.code) return "current";
  if (ctx.busy) return "busy";
  if (ctx.pending) return "pending";
  if (!isFree(plan) && !plan.purchasable) return "closed";
  if (!ctx.current) return "choose";
  const now = ctx.currentPlan ? priceOf(ctx.currentPlan, "month") ?? 0 : 0;
  const target = priceOf(plan, "month") ?? 0;
  if (target < now) return isFree(plan) ? "cancel" : "downgrade";
  if (target === now) return "switch";
  return "upgrade";
}

/** The action of a plan in a cycle: a paid plan without an offer for that cycle cannot be bought in it. */
export function actionIn(plan: PublishedPlan, cycle: Cycle, ctx: ActionContext): PlanAction {
  const held = ctx.current?.planCode === plan.code;
  return !isFree(plan) && priceOf(plan, cycle) === null && !held ? "closed" : actionFor(plan, ctx);
}

/** The plan the page puts forward: the one the catalog badges, else the cheapest paid plan. */
export function recommendedOf(plans: PublishedPlan[]): string | undefined {
  return (plans.find((plan) => plan.badge) ?? plans.find((plan) => !isFree(plan)))?.code;
}

/** The monthly CozX credits a plan grants. */
export function creditsOf(plan: PublishedPlan): PlanFeature | undefined {
  return plan.features.find((f) => f.key === "assistant.credits" && f.valueType === "QUOTA" && f.enabled);
}

/** i18n key (under `plans:features.`) of the features the catalog is known to list; others are not shown. */
export const FEATURE_LABEL: Record<string, string> = {
  "learning.subscription-catalog.access": "catalogAccess",
  "recommendation.agent.advanced": "advancedAgent",
  "assistant.credits": "agentRequests",
};

const FEATURE_ORDER = ["learning.subscription-catalog.access", "recommendation.agent.advanced", "assistant.credits"];

/** The labelled feature keys of one plan, in their usual order; a key without a label would show raw, so it is left out. */
export function featureKeys(plan: PublishedPlan): string[] {
  return plan.features.map((f) => f.key).filter((key) => key in FEATURE_LABEL).sort((a, b) => FEATURE_ORDER.indexOf(a) - FEATURE_ORDER.indexOf(b));
}

export function featureOf(plan: PublishedPlan, key: string): PlanFeature | undefined {
  return plan.features.find((f) => f.key === key);
}

/** The i18n locale tag the plans endpoint takes. */
export const planLocale = (language: string) => (localeOf(language));

/** A plan's finish: frosted glass when free, liquid glass for the featured plan, gold for the priciest paid one. */
export type PlanTier = "glass" | "liquid" | "metal";

export function tiersOf(plans: PublishedPlan[], featured: string | undefined): Record<string, PlanTier> {
  const priciest = [...plans].filter((plan) => !isFree(plan)).sort((a, b) => (priceOf(b, "month") ?? 0) - (priceOf(a, "month") ?? 0))[0]?.code;
  return Object.fromEntries(plans.map((plan) => [plan.code, plan.code === featured ? "liquid" : plan.code === priciest ? "metal" : "glass"]));
}

/** "Học viên Plus" → "Plus": where only the distinguishing words fit, e.g. a phone column head. */
export function shortName(name: string) {
  const words = name.split(" ");
  return words.length > 2 ? words.slice(2).join(" ") : words[words.length - 1];
}
