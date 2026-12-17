import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Heatmap, Text } from "@/shared/ui";
import { DEMO_DATA, demoHistory } from "../demo-history";

/**
 * Achievements: a study calendar. The API only returns this week, so a real build shows this week; the demo build
 * (EXPO_PUBLIC_DEMO_DATA=1) fills about four months behind it.
 */
export function StudyHeatmap({ days }: { days: { date: string; seconds: number }[] }) {
  const { t } = useTranslation("myLearning");
  const merged = useMemo(() => {
    const byDate = new Map((DEMO_DATA ? demoHistory() : []).map((d) => [d.date, d.seconds]));
    for (const d of days) byDate.set(d.date, d.seconds);
    return [...byDate].map(([date, seconds]) => ({ date, seconds }));
  }, [days]);
  const active = merged.filter((d) => d.seconds > 0).length;
  return (
    <View className="gap-3 rounded-xl bg-surface p-5">
      <View className="flex-row flex-wrap items-baseline gap-x-3 gap-y-1">
        <Text className="font-sans-extrabold text-lg">{t("heatmap.title")}</Text>
        <Text className="font-sans-semibold text-sm text-fg-muted">{t("heatmap.summary", { count: active })}</Text>
      </View>
      <Heatmap days={merged} weeks={DEMO_DATA ? 18 : 1} />
    </View>
  );
}
