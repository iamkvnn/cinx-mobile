import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text as RNText, View } from "react-native";
import { Wash } from "@/features/home/components/Wash";
import type { MyCourse } from "@/shared/types/my-learning";
import { colors, PressableScale, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { finishedOn, percentOf, round1, stateOf, tintOf } from "../data";
import { DarkPill, DonePill, NewPill } from "./course-bits";
import { ProgressRing } from "./ProgressRing";
import { Tagged } from "./Tagged";

/** A course as a small cover card, two to a row: status pill, a ring on the cover's edge, title and next step. */
export function CourseTile({ course, pathStep, width }: { course: MyCourse; pathStep?: { step: number; title: string } | null; width: number }) {
  const { t } = useTranslation("myLearning");
  const router = useRouter();
  const state = stateOf(course);
  const pct = percentOf(course);
  const tint = tintOf(course);
  const action = state === "done" ? t("course.review") : state === "new" ? t("course.startShort") : t("course.resume");
  const open = () => router.push(state !== "done" && course.next ? { pathname: "/learn/[courseId]", params: { courseId: course.courseId, lessonId: course.next.lessonId } } : `/learn/${course.courseId}`);
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={t("course.actionLabel", { action, title: course.title })} onPress={open} scaleTo={0.97} className="overflow-hidden rounded-xl bg-surface" style={{ width }}>
      <View className="z-10">
        <View className="aspect-[4/3] overflow-hidden" style={{ backgroundColor: tint }}>
          {course.thumbnailUrl ? <Image source={{ uri: course.thumbnailUrl }} contentFit="cover" transition={150} className="size-full" /> : null}
          <Wash id={`tile-${course.courseId}`} stops={[[0, "#0e0c28", 0], [0.5, "#0e0c28", 0], [1, "#0e0c28", 0.6]]} />
          <View className="absolute left-2.5 top-2.5">{state === "done" ? <DonePill course={course} /> : state === "new" ? <NewPill label={t("course.pill.new")} /> : course.category?.name ? <DarkPill>{course.category.name}</DarkPill> : null}</View>
          {pathStep ? (
            <RNText numberOfLines={1} className="absolute bottom-2 left-3 right-14 font-sans-extrabold text-[10px] tracking-wide text-white/90">
              {t("course.pathCap", { step: pathStep.step, path: pathStep.title.toLocaleUpperCase() })}
            </RNText>
          ) : null}
        </View>
        <View className="absolute -bottom-5 right-2.5 rounded-full shadow-md">
          <ProgressRing value={pct} size={44} color={state === "done" ? colors.ok : tint} accessibilityLabel={t("course.progressLabel", { pct })} />
        </View>
      </View>
      <View className="gap-1 px-3 pb-3 pt-2.5">
        <Text numberOfLines={2} className="min-h-[2.6em] pr-9 font-sans-extrabold text-sm leading-snug">
          {course.title}
        </Text>
        {state === "doing" && course.next ? (
          <Tagged numberOfLines={2} className="font-sans-semibold text-xs leading-snug text-fg-muted" text={t("course.next", { lesson: course.next.lessonTitle })} />
        ) : state === "new" ? (
          <Text numberOfLines={2} className="font-sans-semibold text-xs leading-snug text-fg-muted">
            {t("course.lessons", { n: course.totalItems })}
            {course.instructor ? ` · ${course.instructor.name}` : ""}
          </Text>
        ) : state === "done" ? (
          <Text numberOfLines={2} className="font-sans-semibold text-xs leading-snug text-fg-muted">
            {t("course.doneMeta", { date: finishedOn(course) })}
            {course.avgScore != null ? t("course.doneScore", { score: round1(course.avgScore) }) : ""}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}
