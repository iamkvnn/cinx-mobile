import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { PlanDay } from "@/shared/types/study-plan";
import { colors, Text } from "@/shared/ui";
import { dayMonth, weekdayIndex } from "../dates";

interface WeekStripProps {
  days: PlanDay[];
  today: string;
  selected: string;
  /** "+n" badges right after a busy action, by date. */
  moved?: Record<string, number>;
  /** Minutes actually studied by date; without it past days fall back to finished plan lessons. */
  studied?: Record<string, number>;
  onSelect: (date: string) => void;
}

/** Seven day tiles (cinx-web WeekStrip on a phone): past days show minutes studied, the others minutes planned. */
export function WeekStrip({ days, today, selected, moved = {}, studied, onSelect }: WeekStripProps) {
  const { t } = useTranslation("week");
  const short = t("week.days", { returnObjects: true }) as string[];
  const long = t("week.weekdays", { returnObjects: true }) as string[];

  return (
    <View accessibilityRole="radiogroup" className="flex-row gap-1">
      {days.map((day) => {
        const w = weekdayIndex(day.date);
        const past = day.date < today;
        const rest = !day.free || day.dayOff;
        const done = day.sessions.filter((s) => s.status === "DONE").reduce((sum, s) => sum + s.minutes, 0);
        const planned = day.sessions.reduce((sum, s) => sum + s.minutes, 0);
        const real = past ? studied?.[day.date] : undefined;
        const shown = past ? (real ?? done) : planned;
        const on = day.date === selected;
        const caption =
          past && shown > 0 ? t("week.short", { m: shown })
          : rest && planned === 0 ? (day.dayOff ? t("week.busy") : t("week.restShort"))
          : real === 0 ? "–"
          : t("week.short", { m: planned });
        const pct = Math.min(100, Math.round((shown / Math.max(1, day.capacityMinutes)) * 100));
        return (
          <Pressable
            key={day.date}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t("week.tile", { day: `${long[w]} ${dayMonth(day.date)}`, m: shown })}
            onPress={() => onSelect(day.date)}
            className={`min-w-0 flex-1 items-center gap-1.5 rounded-[14px] border px-1 pt-2 ${on ? "border-brand bg-brand" : rest && planned === 0 ? "border-line bg-soft" : "border-line bg-surface"}`}
            style={{ borderBottomWidth: on ? 5 : 1, borderBottomColor: on ? colors.brandDepth : colors.line, paddingBottom: on ? 4 : 8 }}
          >
            {moved[day.date] ? (
              <View className="absolute -top-2.5 h-5 justify-center rounded-full bg-pop px-1.5">
                <Text className="font-sans-extrabold text-[11px] leading-5 text-on-pop">+{moved[day.date]}</Text>
              </View>
            ) : null}
            <Text className={`font-sans-bold text-[11px] ${on ? "text-white/75" : "text-fg-subtle"}`}>{short[w]}</Text>
            <Text className={`font-sans-extrabold text-lg leading-6 ${on ? "text-white" : day.date === today ? "text-brand" : "text-fg"}`}>{dayMonth(day.date).slice(0, 2)}</Text>
            <View className={`h-1.5 self-stretch overflow-hidden rounded-full ${on ? "bg-white/20" : "bg-soft"}`}>
              <View className={`h-full rounded-full ${on || past ? "bg-pop" : "bg-brand"}`} style={{ width: `${pct}%` }} />
            </View>
            <Text numberOfLines={1} className={`font-sans-bold text-[11px] ${on ? "text-white/75" : "text-fg-subtle"}`}>{caption}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
