import { useRouter } from "expo-router";
import { CalendarPlus, Check, CirclePlay, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { StudyPlan } from "@/shared/types";
import { ActivityRings, Badge, Button, colors, RollingNumber, Text, type Ring } from "@/shared/ui";
import { todayOf } from "../data";
import { TextLink } from "./TextLink";
import { LESSON_KIND_ICON } from "@/shared/lesson-kinds";

const KIND: Record<string, LucideIcon> = LESSON_KIND_ICON;

/** Today's sessions from the study plan: what is done, what is next, each one tap from the player. */
export function TodayList({ plan, studiedMinutes = null }: { plan: StudyPlan | null; /** minutes studied today, from the activity summary; null while unknown */ studiedMinutes?: number | null }) {
  const { t } = useTranslation("learnerHome");
  const router = useRouter();
  const day = todayOf(plan);
  const sessions = day?.sessions ?? [];
  const done = sessions.filter((s) => s.status === "DONE").length;
  const left = sessions.filter((s) => s.status !== "DONE").reduce((sum, s) => sum + s.minutes, 0);
  const nextId = sessions.find((s) => s.status !== "DONE")?.lessonId;
  const goalMinutes = day?.capacityMinutes || plan?.minutesPerDay || 0;
  // no ring for review cards: the queue only counts what is still due, not what was done today
  const rings: (Ring & { id: string })[] = [
    ...(studiedMinutes != null && goalMinutes > 0 ? [{ id: "minutes", value: studiedMinutes, goal: goalMinutes, tone: "brand" as const, label: t("today.rings.minutes") }] : []),
    { id: "lessons", value: done, goal: sessions.length, tone: "ok", label: t("today.rings.lessons") },
  ];

  const head = (
    <View className="flex-row flex-wrap items-baseline gap-x-3 gap-y-1">
      <Text className="font-sans-extrabold text-lg">{t("today.title")}</Text>
      {sessions.length ? <Text className="font-sans-semibold text-sm text-fg-muted">{done === sessions.length ? t("today.allDone", { total: sessions.length }) : t("today.meta", { done, total: sessions.length, left })}</Text> : null}
      <TextLink label={t("today.open")} onPress={() => router.navigate("/learning")} className="ml-auto" />
    </View>
  );

  if (!plan || !sessions.length) {
    return (
      <View className="gap-3 rounded-xl bg-surface p-5">
        {head}
        <Text className="font-sans-medium text-sm text-fg-muted">{plan ? t("today.rest") : t("today.noPlan")}</Text>
        <Button variant="soft" className="self-start" icon={plan ? undefined : CalendarPlus} label={plan ? t("today.restCta") : t("today.noPlanCta")} onPress={() => router.push(plan ? "/courses" : "/learning")} />
      </View>
    );
  }

  return (
    <View className="gap-3 rounded-xl bg-surface p-5">
      {head}
      <View className="flex-row items-center gap-4 rounded-lg bg-canvas px-4 py-3">
        <ActivityRings rings={rings} size={80} stroke={9} />
        <View accessibilityLabel={t("today.rings.label")} className="min-w-0 flex-1 gap-1.5">
          {rings.map((r) => (
            <View key={r.id} className="flex-row items-center gap-2">
              <View className={`size-2 rounded-full ${r.tone === "brand" ? "bg-brand" : "bg-ok"}`} />
              <Text numberOfLines={1} className="shrink font-sans-medium text-sm text-fg-muted">
                {r.label}
              </Text>
              <View className="flex-row items-center">
                <RollingNumber value={r.value} className="font-sans-extrabold text-sm text-fg" />
                <Text className="font-sans-extrabold text-sm text-fg">/{r.goal}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
      <View className="gap-2">
        {sessions.map((s) => {
          const Kind = KIND[s.lessonType ?? "VIDEO"] ?? CirclePlay;
          const isDone = s.status === "DONE";
          return (
            <Pressable
              key={s.lessonId}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/learn/[courseId]", params: { courseId: s.courseId, lessonId: s.lessonId } })}
              className={`flex-row items-center gap-3 rounded-lg px-3 py-2.5 active:bg-soft ${s.lessonId === nextId ? "bg-brand-subtle" : "bg-canvas"}`}
            >
              <View className={`size-10 items-center justify-center rounded-md ${isDone ? "bg-pop" : "bg-surface"}`}>
                {isDone ? <Check size={20} color={colors.onPop} /> : <Kind size={20} color={colors.brand} />}
              </View>
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className={`font-sans-bold text-sm ${isDone ? "text-fg-muted line-through" : ""}`}>
                  {s.lessonTitle}
                </Text>
                <Text numberOfLines={1} className="font-sans-medium text-xs text-fg-muted">
                  {t(`today.kind.${s.lessonType ?? "VIDEO"}`)} · {s.sectionTitle ?? s.courseTitle}
                </Text>
              </View>
              {!isDone && s.lessonId === nextId ? <Badge label={t("today.next")} /> : null}
              <Text className="font-sans-bold text-xs text-fg-muted">{t("hero.minutes", { n: s.minutes })}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
