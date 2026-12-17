import { Check, ChevronDown, GraduationCap, Minus, Sparkles, Wallet, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { formatNumber, formatVnd } from "@/features/cart/format";
import type { PublishedPlan } from "@/shared/types";
import { colors, Hairline } from "@/shared/ui";
import { creditsOf, featureKeys, featureOf, FEATURE_LABEL, hasYearly, priceOf, shortName, tiersOf, yearlySaving, type ActionContext, type Cycle } from "./plans-model";

/** Feature rows by group, in reading order; a key no plan carries is left out. */
const GROUPS: { id: "learn" | "ai"; icon: LucideIcon; keys: string[] }[] = [
  { id: "learn", icon: GraduationCap, keys: ["learning.subscription-catalog.access"] },
  { id: "ai", icon: Sparkles, keys: ["recommendation.agent.advanced", "assistant.credits"] },
];

type Group = { id: string; label: string; icon: LucideIcon; rows: { id: string; label: string; cell: (plan: PublishedPlan) => ReactNode }[] };

/**
 * The full comparison, shown in a sheet from the plans screen (cinx-web PlanCompare on a phone): one head per plan with its price, the featured one
 * framed, then rows in folding groups; each row's name takes its own line above the values so all plans fit without scrolling sideways.
 */
export function PlanCompare({ plans, cycle, ctx, featured }: { plans: PublishedPlan[]; cycle: Cycle; ctx: ActionContext; featured?: string }) {
  const { t } = useTranslation("plans");
  const known = new Set(plans.flatMap((plan) => featureKeys(plan)));
  const top = Math.max(1, ...plans.map((plan) => creditsOf(plan)?.quotaLimit ?? 0));
  const tiers = tiersOf(plans, featured);
  const groups: Group[] = [
    {
      id: "price",
      label: t("compare.groupPrice"),
      icon: Wallet,
      rows: [
        { id: "month", label: t("compare.monthly"), cell: (plan: PublishedPlan) => <Price plan={plan} cycle="month" /> },
        ...(hasYearly(plans) ? [{ id: "year", label: t("compare.yearly"), cell: (plan: PublishedPlan) => <Price plan={plan} cycle="year" /> }] : []),
      ],
    },
    ...GROUPS.map((group) => ({
      id: group.id,
      label: t(`compare.group_${group.id}`),
      icon: group.icon,
      rows: group.keys
        .filter((key) => known.has(key))
        .map((key) => ({ id: key, label: t(`features.${FEATURE_LABEL[key]}`), cell: (plan: PublishedPlan) => <Value plan={plan} featureKey={key} top={top} featured={plan.code === featured} /> })),
    })),
  ].filter((group) => group.rows.length > 0);

  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setClosed((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allClosed = closed.size === groups.length;

  return (
    <View className="px-3 pb-6 pt-1">
      <View className="mb-2 flex-row items-center justify-end gap-4 px-1">
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setClosed(allClosed ? new Set() : new Set(groups.map((g) => g.id)))} className="min-h-10 justify-center rounded-md px-3">
          <RNText className="font-sans-bold text-sm text-brand">{allClosed ? t("compare.openAll") : t("compare.closeAll")}</RNText>
        </Pressable>
      </View>

      <View className="flex-row">
        {plans.map((plan) => (
          <View key={plan.code} className="flex-1 px-1">
            <Head plan={plan} cycle={cycle} ctx={ctx} featured={tiers[plan.code] === "liquid"} />
          </View>
        ))}
      </View>

      {groups.map((group) => {
        const open = !closed.has(group.id);
        const Icon = group.icon;
        return (
          <View key={group.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              onPress={() => toggle(group.id)}
              className="mb-1 mt-3 min-h-14 flex-row items-center gap-3 rounded-xl bg-soft px-3 active:bg-line"
            >
              <View className="size-8 items-center justify-center rounded-lg bg-surface">
                <Icon size={16} color={colors.brand} />
              </View>
              <RNText className="font-sans-extrabold text-base text-brand">{group.label}</RNText>
              {open ? null : <RNText className="font-sans-semibold text-xs text-fg-subtle">{t("compare.hidden", { count: group.rows.length })}</RNText>}
              <View className="ml-auto" style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
                <ChevronDown size={20} color={colors.brand} />
              </View>
            </Pressable>
            {open
              ? group.rows.map((row, index) => (
                  <View key={row.id}>
                    {index > 0 ? <Hairline inset={7} end={7} /> : null}
                    <RNText className="px-2 pb-1 pt-3 font-sans-bold text-xs text-fg-muted">{row.label}</RNText>
                    <View className="flex-row pb-3 pt-1">
                      {plans.map((plan) => (
                        <View key={plan.code} className="flex-1 items-center justify-center px-1">
                          {row.cell(plan)}
                        </View>
                      ))}
                    </View>
                  </View>
                ))
              : null}
          </View>
        );
      })}
    </View>
  );
}

/** A plan's head: short name and price in the chosen cycle; the featured one framed with a tab, the held one tagged. */
function Head({ plan, cycle, ctx, featured }: { plan: PublishedPlan; cycle: Cycle; ctx: ActionContext; featured: boolean }) {
  const { t } = useTranslation("plans");
  const amount = priceOf(plan, cycle);
  const held = ctx.current?.planCode === plan.code;
  return (
    <View className={`overflow-hidden rounded-xl ${featured ? "border-2 border-brand bg-surface" : ""}`}>
      <View className={`items-center py-1 ${featured ? "bg-brand" : ""}`}>
        <RNText className={`font-sans-extrabold text-xs ${featured ? "text-on-brand" : "opacity-0"}`}>{t("cards.recommended")}</RNText>
      </View>
      <View className="items-center gap-0.5 px-1 pb-2 pt-2">
        <RNText numberOfLines={1} className="font-sans-extrabold text-sm text-fg">
          {shortName(plan.name)}
        </RNText>
        <RNText numberOfLines={1} className="font-sans-extrabold text-base tabular-nums text-fg">
          {amount === null ? "—" : formatVnd(amount)}
        </RNText>
        {held ? (
          <View className="rounded-full bg-brand-subtle px-2 py-0.5">
            <RNText className="font-sans-extrabold text-xs text-brand">{t("mine.tagCurrent")}</RNText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Price({ plan, cycle }: { plan: PublishedPlan; cycle: Cycle }) {
  const { t } = useTranslation("plans");
  const amount = priceOf(plan, cycle);
  if (amount === null) return <Dash />;
  const month = priceOf(plan, "month");
  const off = cycle === "year" && month ? Math.round((yearlySaving(plan) / (month * 12)) * 100) : 0;
  return (
    <View className="items-center gap-1">
      <RNText className="font-sans-extrabold text-sm tabular-nums text-fg">{formatVnd(amount)}</RNText>
      {off > 0 ? (
        <View className="rounded-full bg-pop-subtle px-1.5 py-0.5">
          <RNText className="font-sans-extrabold text-xs text-on-pop">{t("cycle.savePct", { p: off })}</RNText>
        </View>
      ) : null}
    </View>
  );
}

/** A quota is its number, its unit and a short bar against the largest; a yes is a ringed tick, a no a faint dash. */
function Value({ plan, featureKey, top, featured }: { plan: PublishedPlan; featureKey: string; top: number; featured: boolean }) {
  const { t } = useTranslation("plans");
  const feature = featureOf(plan, featureKey);
  if (feature?.valueType === "QUOTA" && feature.enabled) {
    const share = feature.quotaUnlimited ? 1 : (feature.quotaLimit ?? 0) / top;
    return (
      <View className="items-center gap-1">
        <RNText className="font-sans-extrabold text-sm tabular-nums text-fg">{feature.quotaUnlimited ? t("table.unlimited") : formatNumber(feature.quotaLimit ?? 0)}</RNText>
        <RNText className="font-sans-semibold text-xs text-fg-subtle">{t("compare.creditsCaption")}</RNText>
        <View className="mt-0.5 h-1.5 w-12 overflow-hidden rounded-full bg-line">
          <View className={`h-full rounded-full bg-brand ${featured ? "" : "opacity-60"}`} style={{ width: `${Math.max(6, share * 100)}%` }} />
        </View>
      </View>
    );
  }
  if (feature?.enabled) {
    return (
      <View accessibilityLabel={t("table.yes")} className="size-7 items-center justify-center rounded-full border-2 border-brand/70">
        <Check size={16} color={colors.brand} strokeWidth={2.5} />
      </View>
    );
  }
  return <Dash />;
}

function Dash() {
  const { t } = useTranslation("plans");
  return (
    <View accessibilityLabel={t("table.no")}>
      <Minus size={20} color={colors.lineStrong} />
    </View>
  );
}
