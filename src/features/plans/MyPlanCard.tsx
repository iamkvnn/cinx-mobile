import { useRouter } from "expo-router";
import { Award, RefreshCw, Sparkles } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text as RNText, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { formatDate, formatNumber } from "@/features/cart/format";
import { Gradient, INK_STOPS } from "@/features/catalog/ink";
import type { AssistantUsage, PublishedPlan, SubscriptionResponse } from "@/shared/types";
import { Button, colors } from "@/shared/ui";
import { isFree } from "./plans-model";

interface MyPlanCardProps {
  /** Null when the caller holds no plan. */
  subscription: SubscriptionResponse | null;
  plan?: PublishedPlan;
  usage?: AssistantUsage;
  pending: boolean;
  busy: boolean;
  onResume?: () => void;
}

/** The plan hero on the ink ground: tier and state, the renewal sentence, the CozX credit ring with what is left, and the one action that fits (resume, upgrade). */
export function MyPlanCard({ subscription, plan, usage, pending, busy, onResume }: MyPlanCardProps) {
  const { t } = useTranslation(["plans", "mEngage", "mShop"]);
  const router = useRouter();
  const end = formatDate(subscription?.currentPeriodEnd);
  const ending = Boolean(subscription?.cancelAtPeriodEnd);
  const grace = subscription?.billingStatus === "GRACE" || subscription?.billingStatus === "PAST_DUE";
  const paid = Boolean(subscription) && Boolean(end) && !(plan && isFree(plan));
  const name = subscription ? (plan?.name ?? subscription.planCode) : t("plans:mine.noneTitle");
  const warn = !pending && (ending || grace);
  const tag = pending ? t("plans:mine.tagPending") : ending ? t("plans:mine.tagEnding", { date: end }) : grace ? t("plans:mine.tagGrace") : t("plans:mine.tagCurrent");
  const message = !subscription
    ? t("mShop:myPlan.noneText")
    : ending
      ? t("plans:mine.ending", { date: end })
      : grace
        ? t("plans:mine.grace")
        : pending
          ? t("plans:mine.pending")
          : paid
            ? t("plans:mine.renews", { date: end })
            : t("plans:mine.free");

  const limit = usage?.limit ?? 0;
  const unlimited = Boolean(usage?.unlimited);
  const hasUsage = Boolean(usage) && (unlimited || limit > 0);
  const left = usage ? Math.max(0, limit - usage.used) : 0;
  const share = unlimited ? 1 : limit > 0 ? left / limit : 0;
  const low = !unlimited && limit > 0 && share <= 0.1;

  return (
    <View className="gap-4 overflow-hidden rounded-xl p-5">
      <Gradient stops={INK_STOPS} from={[0.25, 0]} to={[0.75, 1]} />
      <View pointerEvents="none" className="absolute -right-5 -top-5 opacity-10">
        <Award size={132} color={colors.white} strokeWidth={1.5} />
      </View>

      <View className="gap-2">
        {subscription ? (
          <View className={`self-start rounded-full px-2.5 py-0.5 ${warn ? "bg-warn-subtle" : "bg-white/15"}`}>
            <RNText className={`font-sans-extrabold text-xs ${warn ? "text-warn-strong" : "text-white"}`}>{tag}</RNText>
          </View>
        ) : null}
        <RNText className="font-sans-extrabold text-2xl leading-[30px] tracking-tight text-white">{name}</RNText>
        <RNText className="font-sans text-sm leading-[20px] text-white/80">{message}</RNText>
      </View>

      {subscription && hasUsage && usage ? (
        <View className="flex-row items-center gap-3.5">
          <Ring share={share} low={low} />
          <View className="flex-1 gap-1">
            <RNText className="font-sans-extrabold text-base leading-[22px] text-white">
              {unlimited ? t("mEngage:plans.leftUnlimited") : t("mEngage:plans.left", { left: formatNumber(left), total: formatNumber(limit) })}
            </RNText>
            <View className="flex-row items-center gap-1">
              <RefreshCw size={13} color="rgba(255,255,255,0.65)" />
              <RNText className="font-sans-semibold text-xs text-white/65">{t("plans:mine.resets", { date: formatDate(usage.resetsAt) })}</RNText>
            </View>
          </View>
        </View>
      ) : null}

      {paid && ending && onResume ? (
        <Button variant="pop" size="lg" label={busy ? t("plans:action.busy") : t("plans:action.resume")} loading={busy} onPress={onResume} />
      ) : null}
      {!paid && !pending ? (
        <Button variant="pop" size="lg" icon={Sparkles} label={subscription ? t("plans:action.upgrade") : t("plans:action.choose")} onPress={() => router.push("/plans")} />
      ) : null}
    </View>
  );
}

const RING = 60;
const STROKE = 7;

/** What is left of this period's credits as an arc; lime, amber when nearly out. */
function Ring({ share, low }: { share: number; low: boolean }) {
  const r = (RING - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const fill = Math.max(0, Math.min(1, share)) * c;
  return (
    <View style={{ width: RING, height: RING }} className="items-center justify-center">
      <Svg width={RING} height={RING} style={{ position: "absolute" }}>
        <Circle cx={RING / 2} cy={RING / 2} r={r} stroke="rgba(255,255,255,0.18)" strokeWidth={STROKE} fill="none" />
        {fill > 0 ? (
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={r}
            stroke={low ? colors.warn : colors.pop}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={[fill, c]}
            fill="none"
            rotation={-90}
            origin={`${RING / 2}, ${RING / 2}`}
          />
        ) : null}
      </Svg>
      <Sparkles size={20} color={colors.white} />
    </View>
  );
}
