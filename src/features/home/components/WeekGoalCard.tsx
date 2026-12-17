import { useRouter } from "expo-router";
import { Target } from "lucide-react-native";
import { StreakFlame } from "@/features/gamification/StreakFlame";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ProgressRing } from "@/features/my-learning/components/ProgressRing";
import { clock } from "@/features/my-learning/data";
import { colors, RollingNumber, Text } from "@/shared/ui";
import { TextLink } from "./TextLink";

/** The week in two lines: minutes against the plan's goal, and the streak. Figures sit in sentences, not tiles. */
export function WeekGoalCard({ days, today, weekSeconds, goalMinutes, streak }: { days: { date: string; seconds: number }[]; today?: string; weekSeconds: number | null; goalMinutes: number | null; streak: number | null }) {
  const { t } = useTranslation(["learnerHome", "myLearning"]);
  const router = useRouter();
  const labels = t("myLearning:week.days", { returnObjects: true }) as string[];
  const peak = Math.max(1, ...days.map((d) => d.seconds));
  const minutes = Math.round((weekSeconds ?? 0) / 60);
  const pct = goalMinutes ? Math.min(100, Math.round((minutes / goalMinutes) * 100)) : 0;
  const left = goalMinutes ? Math.max(0, goalMinutes - minutes) : 0;
  return (
    <View className="gap-4 rounded-xl bg-surface p-5">
      <Text className="font-sans-extrabold text-lg">{t("learnerHome:week.title")}</Text>
      <View className="flex-row items-center gap-4">
        <ProgressRing value={pct} size={76} textClassName="text-fg" />
        <View className="min-w-0 flex-1 gap-2">
          <View className="flex-row items-start gap-2">
            <View className="mt-0.5">
              <Target size={16} color={colors.brand} />
            </View>
            <View className="flex-1">
              <View className="flex-row flex-wrap items-center">
                <RollingNumber value={minutes} format={(n) => t("learnerHome:week.minutesValue", { n })} className="font-sans-extrabold text-sm text-fg" />
                <Text className="font-sans-medium text-sm text-fg-muted"> {goalMinutes ? t("learnerHome:week.ofGoal", { goal: clock(goalMinutes) }) : t("learnerHome:week.studiedSuffix")}</Text>
              </View>
              {goalMinutes ? <Text className="font-sans-medium text-xs text-fg-muted">{left > 0 ? t("learnerHome:week.left", { left: clock(left) }) : t("learnerHome:week.reached")}</Text> : null}
            </View>
          </View>
          <View className="flex-row items-start gap-2">
            <View className="mt-0.5">
              <StreakFlame days={streak ?? 0} className="h-5 w-4" />
            </View>
            {streak ? (
              <View className="flex-1 flex-row flex-wrap items-center">
                <RollingNumber value={streak} format={(n) => t("learnerHome:week.streakValue", { n })} className="font-sans-extrabold text-sm text-fg" />
                <Text className="font-sans-medium text-sm text-fg-muted"> {t("learnerHome:week.streakSuffix")}</Text>
              </View>
            ) : <Text className="flex-1 font-sans-medium text-sm text-fg-muted">{t("learnerHome:week.streakNone")}</Text>}
          </View>
        </View>
      </View>
      {days.length ? (
        <View className="flex-row items-end gap-2">
          {days.map((d, i) => (
            <View key={d.date} accessible accessibilityLabel={t("learnerHome:week.day", { day: labels[i] ?? "", minutes: Math.round(d.seconds / 60) })} className="flex-1 items-center gap-1">
              <View className="h-12 w-full justify-end overflow-hidden rounded-sm bg-soft">
                <View className={`w-full rounded-sm ${d.date === today ? "bg-brand" : "bg-pop"}`} style={{ height: `${(d.seconds / peak) * 100}%` }} />
              </View>
              <Text className={`font-sans-bold text-xs ${d.date === today ? "text-brand" : "text-fg-subtle"}`}>{labels[i]}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <TextLink label={t("learnerHome:week.achievements")} onPress={() => router.navigate({ pathname: "/learning", params: { view: "achievements" } })} />
    </View>
  );
}
