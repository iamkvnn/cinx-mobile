import { useRouter } from "expo-router";
import { Flag, MapPin, Route } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { dayMonth, type PathStop } from "@/features/my-learning/data";
import type { LearningPathResponse, StudyPlan } from "@/shared/types";
import { Button, colors, Text } from "@/shared/ui";
import { TextLink } from "./TextLink";

/** The learner's path in a card: where they are, one segment per course, and the finish date against the plan. */
export function PathCard({ path, stops, plan }: { path: LearningPathResponse | null; stops: PathStop[]; plan: StudyPlan | null }) {
  const { t } = useTranslation("learnerHome");
  const router = useRouter();
  if (!path || !stops.length) {
    return (
      <View className="gap-3 rounded-xl bg-surface p-5">
        <Text className="font-sans-extrabold text-lg">{t("path.title")}</Text>
        <Text className="font-sans-medium text-sm text-fg-muted">{t("path.none")}</Text>
        <Button variant="soft" className="self-start" icon={Route} label={t("path.noneCta")} onPress={() => router.push("/paths")} />
      </View>
    );
  }
  const at = stops.findIndex((s) => s.state === "current");
  const current = stops[at] ?? stops[stops.length - 1];
  const done = path.completedItems ?? 0;
  const total = path.totalItems ?? 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const phase = current.phase || current.title;
  return (
    <View className="gap-3 rounded-xl bg-surface p-5">
      <View className="flex-row items-baseline gap-3">
        <Text className="font-sans-extrabold text-lg">{t("path.title")}</Text>
        <Text className="font-sans-semibold text-sm text-fg-muted">{t("path.step", { n: at < 0 ? stops.length : at + 1, total: stops.length })}</Text>
      </View>
      <Text numberOfLines={2} className="font-sans-bold text-base">
        {path.title}
      </Text>
      <View accessibilityRole="image" accessibilityLabel={`${t("path.progressLabel", { path: path.title ?? "" })}: ${t("path.progress", { done, total, pct })}`} className="flex-row gap-1.5">
        {stops.map((s) => (
          <View key={s.courseId} className="h-2 flex-1 overflow-hidden rounded-full bg-soft">
            <View className={`h-full rounded-full ${s.state === "done" ? "bg-pop" : "bg-brand"}`} style={{ width: `${s.total ? (s.done / s.total) * 100 : 0}%` }} />
          </View>
        ))}
      </View>
      <View className="gap-1.5">
        <View className="flex-row items-start gap-2">
          <View className="mt-0.5">
            <MapPin size={16} color={colors.brand} />
          </View>
          <Text numberOfLines={2} className="flex-1 font-sans-medium text-sm text-fg-muted">
            {phase ? `${t("path.phase", { phase })} · ` : ""}
            {t("path.progress", { done, total, pct })}
          </Text>
        </View>
        {plan ? (
          <View className="flex-row items-start gap-2">
            <View className="mt-0.5">
              <Flag size={16} color={colors.brand} />
            </View>
            <Text className="flex-1 font-sans-medium text-sm text-fg-muted">
              {t("path.finish", { date: dayMonth(plan.finishDate) })} · <Text className={`font-sans-bold text-sm ${plan.lateDays > 0 ? "text-warn-strong" : "text-ok-strong"}`}>{plan.lateDays > 0 ? t("path.late", { n: plan.lateDays }) : t("path.onTrack")}</Text>
            </Text>
          </View>
        ) : null}
      </View>
      <TextLink label={t("path.open")} onPress={() => router.push("/paths")} />
    </View>
  );
}
