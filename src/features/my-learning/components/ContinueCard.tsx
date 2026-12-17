import { useRouter } from "expo-router";
import { Play } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text as RNText, View } from "react-native";
import { Wash } from "@/features/home/components/Wash";
import type { MyCourse } from "@/shared/types/my-learning";
import { colors, PressableScale, ProgressBar, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { percentOf, tintOf } from "../data";
import { DarkPill } from "./course-bits";
import { Tagged } from "./Tagged";

/** The course to pick up (or the newest not started): its cover, next lesson and progress, the whole card is the action. */
export function ContinueCard({ course, mode }: { course: MyCourse; mode: "resume" | "start" }) {
  const { t } = useTranslation(["myLearning", "mLearn"]);
  const router = useRouter();
  const pct = percentOf(course);
  const next = course.next;
  const open = () => router.push(next ? { pathname: "/learn/[courseId]", params: { courseId: course.courseId, lessonId: next.lessonId } } : `/learn/${course.courseId}`);
  return (
    <View>
      <RNText className="mb-1.5 px-4 font-sans-semibold text-xs uppercase tracking-wider text-fg-subtle">{t("mLearn:library.continue")}</RNText>
      <PressableScale accessibilityRole="button" accessibilityLabel={t("myLearning:course.actionLabel", { action: t(mode === "start" ? "myLearning:hero.start" : "myLearning:hero.resume"), title: course.title })} onPress={open} scaleTo={0.98} className="overflow-hidden rounded-xl bg-surface">
        <View className="h-36 overflow-hidden" style={{ backgroundColor: tintOf(course) }}>
          {course.thumbnailUrl ? <Image source={{ uri: course.thumbnailUrl }} contentFit="cover" transition={150} className="size-full" /> : null}
          <Wash id={`continue-${course.courseId}`} stops={[[0, "#0e0c28", 0], [0.5, "#0e0c28", 0], [1, "#0e0c28", 0.55]]} />
          {course.category?.name ? <View className="absolute left-3 top-3"><DarkPill>{course.category.name}</DarkPill></View> : null}
          <View className="absolute bottom-3 right-3 size-12 items-center justify-center rounded-full bg-pop">
            <Play size={20} color={colors.onPop} fill={colors.onPop} />
          </View>
        </View>
        <View className="gap-2 px-4 pb-4 pt-3.5">
          <Text numberOfLines={2} className="font-sans-extrabold text-base leading-snug">
            {course.title}
          </Text>
          {next ? <Tagged numberOfLines={1} className="font-sans-semibold text-sm text-fg-muted" text={t("myLearning:course.next", { lesson: next.lessonTitle })} /> : null}
          <View className="flex-row items-center gap-3">
            <ProgressBar value={pct / 100} className="flex-1" />
            <Text className="font-sans-bold text-xs text-fg-muted">{t("myLearning:hero.progress", { pct, done: course.completedItems, total: course.totalItems })}</Text>
          </View>
        </View>
      </PressableScale>
    </View>
  );
}
