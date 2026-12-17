import type { TFunction } from "i18next";
import { Check, Sparkles } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { Gradient, type GradientStop } from "@/features/catalog/ink";
import { formatNumber, formatVnd } from "@/features/cart/format";
import type { PublishedPlan } from "@/shared/types";
import { colors } from "@/shared/ui";
import { creditsOf, featureKeys, featureOf, FEATURE_LABEL, isFree, perMonth, priceOf, yearlySaving, type Cycle, type PlanTier } from "./plans-model";

// gold, after cinx-web's plan-cards.css (--m-deep / --m-ink)
const GOLD = { deep: "#8a4b0f", ink: "#3b1d06", muted: "#5b3510" };
const LIQUID: GradientStop[] = [[0, "#5143d6"], [0.55, "#2a2470"], [1, "#16143a"]];
const METAL: GradientStop[] = [[0, "#f2b45a"], [0.45, "#fbe3b6"], [1, "#fff5e2"]];

interface PlanCardProps {
  plan: PublishedPlan;
  prev?: PublishedPlan;
  cycle: Cycle;
  tier: PlanTier;
  held: boolean;
  width: number;
  onPress: () => void;
}

/** What the plan has, as short lines: the credit quota, then each labelled feature it includes, then how much more credit than the plan before. */
function highlightsOf(plan: PublishedPlan, prev: PublishedPlan | undefined, t: TFunction): string[] {
  const lines: string[] = [];
  const credits = creditsOf(plan);
  if (credits) lines.push(credits.quotaUnlimited ? t("mEngage:plans.creditsUnlimited") : t("mEngage:plans.credits", { n: formatNumber(credits.quotaLimit ?? 0) }));
  for (const key of featureKeys(plan)) {
    const feature = featureOf(plan, key);
    if (feature?.valueType === "BOOLEAN" && feature.enabled) lines.push(t(`plans:features.${FEATURE_LABEL[key]}`));
  }
  const was = prev ? (creditsOf(prev)?.quotaLimit ?? 0) : 0;
  const times = was > 0 ? Math.round((credits?.quotaLimit ?? 0) / was) : 0;
  if (times > 1) lines.push(t("plans:cards.moreCredits", { times: formatNumber(times) }));
  return lines.slice(0, 5);
}

/** One plan as a swipeable card, its finish rising with the tier (plain, the dark liquid ticket, gold): badge, name, price for the cycle, and what it has. The action is the screen's sticky button. */
export function PlanCard({ plan, prev, cycle, tier, held, width, onPress }: PlanCardProps) {
  const { t } = useTranslation(["plans", "mEngage"]);
  const ticket = tier === "liquid";
  const metal = tier === "metal";
  const free = isFree(plan);
  const price = priceOf(plan, cycle);
  const per = free ? "" : cycle === "year" ? t("plans:cycle.perYear") : t("plans:cycle.perMonth");
  const note = free
    ? t("plans:cycle.noCard")
    : cycle === "year"
      ? t("plans:cycle.yearlyNote", { price: formatVnd(perMonth(plan) ?? 0), saving: formatVnd(yearlySaving(plan)) })
      : t("plans:cycle.monthlyNote");
  const strong = ticket ? "text-white" : metal ? "" : "text-fg";
  const muted = ticket ? "text-white/70" : metal ? "" : "text-fg-muted";
  const mStyle = metal ? { color: GOLD.ink } : undefined;
  const mMuted = metal ? { color: GOLD.muted } : undefined;
  const tick = ticket ? colors.pop : metal ? GOLD.deep : colors.brand;
  const lines = highlightsOf(plan, prev, t);

  return (
    <Pressable accessibilityLabel={plan.name} onPress={onPress} style={{ width }}>
      <View className={`flex-1 gap-4 overflow-hidden rounded-xl p-5 ${ticket || metal ? "" : "bg-surface"}`}>
        {ticket ? <Gradient stops={LIQUID} from={[0.1, 0]} to={[0.9, 1]} /> : null}
        {metal ? <Gradient stops={METAL} from={[0.1, 0]} to={[0.9, 1]} /> : null}

        <View className="min-h-7 flex-row flex-wrap items-center gap-2">
          {ticket ? (
            <View className="flex-row items-center gap-1 rounded-full bg-pop px-2.5 py-1">
              <Sparkles size={13} color={colors.onPop} />
              <RNText className="font-sans-extrabold text-xs text-on-pop">{plan.badge ?? t("plans:cards.recommended")}</RNText>
            </View>
          ) : null}
          {held ? (
            <View className={`rounded-full px-2.5 py-1 ${ticket ? "bg-white/15" : metal ? "bg-white/55" : "bg-brand-subtle"}`}>
              <RNText className={`font-sans-extrabold text-xs ${ticket ? "text-white" : "text-brand"}`} style={metal ? { color: GOLD.ink } : undefined}>
                {t("plans:mine.tagCurrent")}
              </RNText>
            </View>
          ) : null}
        </View>

        <View className="gap-1">
          <RNText className={`font-sans-extrabold text-xl leading-[26px] ${strong}`} style={mStyle}>
            {plan.name}
          </RNText>
          <View className="flex-row flex-wrap items-baseline gap-x-1">
            <RNText className={`font-sans-extrabold text-4xl leading-[42px] tracking-[-0.5px] ${strong}`} style={mStyle}>
              {price === null ? "—" : formatVnd(price)}
            </RNText>
            {per ? (
              <RNText className={`font-sans-semibold text-sm ${muted}`} style={mMuted}>
                {per}
              </RNText>
            ) : null}
          </View>
          {price === null ? null : (
            <RNText className={`font-sans-semibold text-xs ${ticket ? "text-pop" : "text-fg-subtle"}`} style={mMuted}>
              {note}
            </RNText>
          )}
        </View>

        <View className={`h-px ${ticket ? "bg-white/15" : metal ? "bg-black/10" : "bg-line"}`} />

        <View className="gap-3">
          {lines.map((line) => (
            <View key={line} className="flex-row items-start gap-2.5">
              <Check size={17} color={tick} strokeWidth={2.5} />
              <RNText className={`flex-1 font-sans-semibold text-sm leading-[20px] ${ticket ? "text-white" : "text-fg"}`} style={metal ? { color: GOLD.ink } : undefined}>
                {line}
              </RNText>
            </View>
          ))}
        </View>
      </View>
    </Pressable>
  );
}
