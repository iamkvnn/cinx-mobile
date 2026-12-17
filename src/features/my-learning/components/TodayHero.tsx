import { useRouter } from "expo-router";
import { Compass, Play } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text as RNText, View } from "react-native";
import type { MyCourse } from "@/shared/types/my-learning";
import { Button, Text } from "@/shared/ui";
import { mmss, percentOf } from "../data";
import { Band } from "./Band";

/** The dark "Hôm nay" band: the one course to resume, its next lesson and progress (the plan's hero is in week/TodayPlan). */
export function TodayHero({ course, name, mode }: { course?: MyCourse; name: string; mode: "resume" | "start" | "allDone" }) {
  const { t } = useTranslation("myLearning");
  const router = useRouter();

  if (mode === "allDone" || !course) {
    return (
      <Band>
        <View className="gap-2.5 px-5 py-5">
          <RNText className="font-sans-extrabold text-xs tracking-wide text-pop">{t("hero.eyebrow")}</RNText>
          <Text className="font-sans-extrabold text-3xl leading-tight tracking-tight text-white">{t("hero.allDone")}</Text>
          <Text className="font-sans-semibold text-sm text-white/80">{t("hero.allDoneText")}</Text>
          <Button variant="pop" size="lg" icon={Compass} label={t("hero.explore")} onPress={() => router.push("/courses")} className="mt-2 self-start" />
        </View>
      </Band>
    );
  }

  const pct = percentOf(course);
  const next = course.next;
  const at = mode === "resume" && next?.lessonType === "VIDEO" && next.positionSeconds ? t("hero.stoppedAt", { at: mmss(next.positionSeconds) }) : "";
  return (
    <Band>
      <View className="gap-2.5 px-5 py-5">
        <RNText className="font-sans-extrabold text-xs tracking-wide text-pop">{t("hero.eyebrow")}</RNText>
        <Text className="font-sans-extrabold text-2xl leading-tight tracking-tight text-white">{name ? t("hero.greeting", { name }) : t("hero.greetingNoName")}</Text>
        <Text className="mt-1 font-sans-extrabold text-lg leading-snug text-white">{course.title}</Text>
        {next ? (
          <Text className="font-sans-semibold text-sm leading-snug text-white/80">
            {t("hero.next", { ch: next.sectionPosition, b: next.lessonPosition, lesson: next.lessonTitle })}
            {at}
          </Text>
        ) : null}
        <View className="items-start gap-3.5 pt-2">
          <Button
            variant="pop"
            size="lg"
            icon={Play}
            label={t(mode === "start" ? "hero.start" : "hero.resume")}
            onPress={() => router.push(next ? { pathname: "/learn/[courseId]", params: { courseId: course.courseId, lessonId: next.lessonId } } : `/learn/${course.courseId}`)}
          />
          <View className="w-full max-w-56 gap-2">
            <Text className="font-sans-bold text-xs text-white/75">{t("hero.progress", { pct, done: course.completedItems, total: course.totalItems })}</Text>
            <View className="h-2 overflow-hidden rounded-lg bg-white/20">
              <View className="h-full bg-pop" style={{ width: `${pct}%` }} />
            </View>
          </View>
        </View>
      </View>
    </Band>
  );
}
