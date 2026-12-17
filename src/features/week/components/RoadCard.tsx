import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { colors, Icon, Text } from "@/shared/ui";

export interface Milestone {
  courseId: string;
  title: string;
  /** 0 to 100 */
  percent: number;
}

interface Props {
  milestones: Milestone[];
  finish: { date?: string; tone: "ok" | "late" | "none" | "done"; caption: string };
}

/** The plan as a short road: the finish date against the plan, then each course in order with its progress. */
export function RoadCard({ milestones, finish }: Props) {
  const { t } = useTranslation("week");
  const current = milestones.findIndex((m) => m.percent < 100);
  // more than five courses: a window around the current one, numbered as in the whole list
  const start = Math.min(Math.max(0, (current < 0 ? milestones.length : current) - 1), Math.max(0, milestones.length - 5));
  const shown = milestones.slice(start, start + 5);
  return (
    <View className="gap-4 rounded-xl bg-ink p-4">
      <View className="flex-row items-center gap-3">
        <View className="size-11 items-center justify-center rounded-full bg-pop">
          <Icon name={finish.tone === "done" ? "trophy" : "flag"} size={22} color={colors.fg} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="font-learn-bold text-xl text-white">{finish.date ?? t("finish.noneDate")}</Text>
          <Text className={`font-sans text-xs ${finish.tone === "late" ? "text-warn" : "text-white/70"}`}>{finish.caption}</Text>
        </View>
      </View>
      <View className="gap-3">
        {shown.map((m, i) => {
          const index = start + i;
          const done = m.percent >= 100;
          const isCurrent = index === current;
          return (
            <View key={m.courseId} className="flex-row items-center gap-3">
              <View className={`size-6 items-center justify-center rounded-full ${done ? "bg-pop" : isCurrent ? "bg-brand" : "bg-white/20"}`}>
                {done ? <Icon name="checkmark" size={14} color={colors.fg} /> : <Text className="font-sans-bold text-xs text-white">{index + 1}</Text>}
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <Text numberOfLines={1} className={`font-sans text-sm ${isCurrent ? "font-sans-semibold text-white" : "text-white/75"}`}>
                  {m.title}
                </Text>
                {isCurrent ? (
                  <View className="h-1.5 overflow-hidden rounded-full bg-white/20">
                    <View className="h-full rounded-full bg-pop" style={{ width: `${m.percent}%` }} />
                  </View>
                ) : null}
              </View>
              <Text className={`font-sans-semibold text-xs ${done ? "text-pop" : "text-white/60"}`}>{done ? t("road.done") : isCurrent ? `${m.percent}%` : ""}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
