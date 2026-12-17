import { useRouter } from "expo-router";
import { Target } from "lucide-react-native";
import { StreakFlame } from "@/features/gamification/StreakFlame";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Button, colors, RollingNumber, Text } from "@/shared/ui";

/** This week: time against the plan (a ring) or, with no plan, the time and one way to set a goal; streak and 7 days. */
export function WeekCard({ weekSeconds, goalMinutes, days, today, streak }: { weekSeconds: number | null; goalMinutes: number | null; days: { date: string; seconds: number }[]; today: string; streak: number | null }) {
  const { t } = useTranslation("myLearning");
  const router = useRouter();
  const labels = t("week.days", { returnObjects: true }) as string[];
  const minutes = weekSeconds == null ? null : Math.round(weekSeconds / 60);
  const time = minutes == null ? t("week.unknown") : duration(minutes, t);
  const hasPlan = goalMinutes != null && goalMinutes > 0;
  const pct = hasPlan && minutes != null ? Math.min(100, (minutes / goalMinutes) * 100) : 0;
  const reached = hasPlan && minutes != null && minutes >= goalMinutes;
  const tone = streak == null ? "" : streak <= 0 ? "bg-soft" : streak >= 100 ? "bg-warn-subtle" : streak >= 30 ? "bg-brand-subtle" : "bg-warn-subtle";
  const toneText = streak == null ? "" : streak <= 0 ? "text-fg-muted" : streak >= 30 && streak < 100 ? "text-brand" : "text-warn-strong";

  return (
    <View className="flex-row items-center gap-4 rounded-xl bg-surface p-5">
      {hasPlan ? (
        <View accessible accessibilityRole="image" accessibilityLabel={t("week.ringLabel", { time })} className="size-[132px] items-center justify-center">
          <Ring pct={pct} />
          <View className="items-center px-4">
            {minutes == null ? <Text className="font-sans-extrabold text-[26px] leading-8 text-fg">{time}</Text> : <RollingNumber value={minutes} format={(n) => duration(n, t)} className="font-sans-extrabold text-[26px] text-fg" style={{ lineHeight: 32 }} />}
            <Text className="text-center font-sans-semibold text-[11.5px] leading-snug text-fg-subtle">{t("week.ringOf", { goal: duration(goalMinutes, t) })}</Text>
          </View>
        </View>
      ) : (
        <View className="size-[132px] items-center justify-center rounded-full border-2 border-line bg-soft px-3">
          <Text className="font-sans-extrabold text-[26px] leading-8 text-fg">{time}</Text>
          <Text className="text-center font-sans-semibold text-[11.5px] leading-snug text-fg-subtle">{t("week.noPlanRing")}</Text>
        </View>
      )}
      <View className="min-w-0 flex-1 gap-1">
        {hasPlan ? (
          <>
            <Text className="font-sans-extrabold text-[17px] leading-tight">{reached ? t("week.reached") : t("week.steady")}</Text>
            <Text className="font-sans-semibold text-[13px] leading-snug text-fg-muted">{reached ? t("week.reachedText") : minutes == null ? "" : t("week.left", { left: duration(goalMinutes - minutes, t) })}</Text>
            {streak != null ? (
              <View className={`mt-1.5 h-[38px] flex-row items-center gap-1.5 self-start rounded-xl px-3 ${tone}`}>
                <StreakFlame days={streak} className="h-6 w-5" />
                {streak > 0 ? <RollingNumber value={streak} format={(n) => t("week.streak", { n })} className={`font-sans-extrabold text-sm ${toneText}`} /> : <Text className={`font-sans-extrabold text-sm ${toneText}`}>{t("week.relight")}</Text>}
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Text className="font-sans-extrabold text-[17px] leading-tight">{t("week.noPlan")}</Text>
            <Text className="font-sans-semibold text-[13px] leading-snug text-fg-muted">{t("week.noPlanText")}</Text>
            <Button size="sm" icon={Target} label={t("week.setPlan")} onPress={() => router.push("/week")} className="mt-1.5 self-start" />
          </>
        )}
        {days.length ? (
          <View className="mt-2 flex-row gap-1.5">
            {days.map((day, i) => (
              <View key={day.date} className={`h-[34px] flex-1 items-center justify-center rounded-[9px] ${day.seconds > 0 ? "bg-pop" : "bg-soft"} ${day.date === today ? "border-2 border-brand" : ""}`}>
                <Text className={`font-sans-extrabold text-[10.5px] ${day.seconds > 0 ? "text-on-pop" : "text-fg-subtle"}`}>{labels[i]}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The big ring is drawn here (not ProgressRing): the number sits beside it, in the card's own surface. */
function Ring({ pct }: { pct: number }) {
  const size = 132;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.soft} strokeWidth={stroke} fill="none" />
      {pct > 0 ? <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.brand} strokeWidth={stroke} fill="none" strokeDasharray={`${(c * pct) / 100} ${c}`} /> : null}
    </Svg>
  );
}

function duration(minutes: number, t: TFunction<"myLearning">) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return t("time.m", { m: rest });
  if (rest === 0) return t("time.h", { h });
  return t("time.hm", { h, m: rest });
}
