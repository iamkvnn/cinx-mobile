import { Check, Flame, Timer } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { formatNumber } from "@/features/cart/format";
import { colors, Hairline, RollingNumber, Text } from "@/shared/ui";
import { Tagged } from "./Tagged";

/** The habits as one grouped card: a flame line for the streak (and its record), then hours learned and courses finished. */
export function HabitStrip({ streak, longest, totalSeconds, done }: { streak: number | null; longest: number | null; totalSeconds: number | null; done: number }) {
  const { t } = useTranslation(["myLearning", "mLearn"]);
  const dash = t("myLearning:week.unknown");
  const hours = totalSeconds == null ? null : Math.round(totalSeconds / 3600);
  const lead = "font-sans-extrabold text-xl";
  return (
    <View className="overflow-hidden rounded-xl bg-surface">
      <View className="flex-row items-center gap-3.5 px-4 py-4">
        <View className="size-12 items-center justify-center rounded-full bg-warn-subtle">
          <Flame size={24} color={colors.warn} />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          {streak == null ? (
            <Text className={lead}>{dash}</Text>
          ) : streak > 0 ? (
            <RollingNumber value={streak} format={(n) => t("mLearn:habitsLine.streak", { n })} className={lead} style={{ color: colors.fg, lineHeight: 26 }} />
          ) : (
            <Text className={lead}>{t("mLearn:habitsLine.noStreak")}</Text>
          )}
          {longest != null ? <Text className="font-sans-semibold text-sm text-fg-muted">{t("mLearn:habitsLine.longest", { n: longest })}</Text> : null}
        </View>
      </View>
      <Hairline inset={14} />
      <View className="min-h-12 flex-row items-center gap-3 px-4 py-2">
        <View className="size-8 items-center justify-center rounded-lg bg-brand-subtle">
          <Timer size={17} color={colors.brand} />
        </View>
        {hours == null ? <Text className="flex-1 font-sans-semibold text-base text-fg-muted">{dash}</Text> : <Tagged className="flex-1 font-sans-semibold text-base text-fg-muted" text={t("mLearn:habitsLine.hours", { n: formatNumber(hours) })} />}
      </View>
      <Hairline inset={52.5} />
      <View className="min-h-12 flex-row items-center gap-3 px-4 py-2">
        <View className="size-8 items-center justify-center rounded-lg bg-ok-subtle">
          <Check size={17} color={colors.okStrong} />
        </View>
        <Tagged className="flex-1 font-sans-semibold text-base text-fg-muted" text={t("mLearn:habitsLine.done", { n: done })} />
      </View>
    </View>
  );
}
