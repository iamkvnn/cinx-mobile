import { useRouter } from "expo-router";
import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { MyCourse } from "@/shared/types/my-learning";
import { colors, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { finishedOn, percentOf, round1, stateOf, tintOf, whenLabel } from "../data";
import { DonePill } from "./course-bits";
import { ProgressRing } from "./ProgressRing";
import { Tagged } from "./Tagged";

/** Where a row's text starts: px-4 (14) + the 64dp cover + gap-3 (10.5). */
export const COURSE_ROW_INSET = 88.5;

/** One course as a compact row (cover, title, next lesson or status, a progress ring); the whole row opens the lesson. */
export function CourseRow({ course, pathStep }: { course: MyCourse; pathStep?: { step: number; title: string } | null }) {
  const { t } = useTranslation("myLearning");
  const router = useRouter();
  const state = stateOf(course);
  const pct = percentOf(course);
  const tint = tintOf(course);
  const action = state === "done" ? t("course.review") : state === "new" ? t("course.startShort") : t("course.resume");
  const open = () => router.push(state !== "done" && course.next ? { pathname: "/learn/[courseId]", params: { courseId: course.courseId, lessonId: course.next.lessonId } } : `/learn/${course.courseId}`);
  const meta = [
    pathStep ? t("course.path", { step: pathStep.step, path: pathStep.title }) : null,
    state === "doing" && course.lastActivityAt ? whenLabel(course.lastActivityAt, t) : null,
    state === "doing" ? `${course.completedItems}/${course.totalItems}` : null,
  ].filter(Boolean).join(" · ");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t("course.actionLabel", { action, title: course.title })} onPress={open} className="flex-row items-center gap-3 px-4 py-3 active:bg-soft">
      <View className="h-12 w-16 overflow-hidden rounded-lg" style={{ backgroundColor: tint }}>
        {course.thumbnailUrl ? <Image source={{ uri: course.thumbnailUrl }} contentFit="cover" className="size-full" /> : null}
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text numberOfLines={2} className="font-sans-extrabold text-[14.5px] leading-snug">
          {course.title}
        </Text>
        {state === "doing" ? (
          course.next ? <Tagged numberOfLines={1} className="font-sans-semibold text-xs text-fg-muted" text={t("course.next", { lesson: course.next.lessonTitle })} /> : null
        ) : state === "new" ? (
          <Text numberOfLines={1} className="font-sans-semibold text-xs text-fg-muted">
            {t("course.pill.notStarted")} · {t("course.lessons", { n: course.totalItems })}
          </Text>
        ) : (
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
            <DonePill course={course} />
            <Text numberOfLines={1} className="font-sans-semibold text-xs text-fg-muted">
              {t("course.doneMeta", { date: finishedOn(course) })}
              {course.avgScore != null ? ` · ${t("course.score", { score: round1(course.avgScore) })}` : ""}
            </Text>
          </View>
        )}
        {meta ? (
          <Text numberOfLines={1} className="font-sans-medium text-xs text-fg-subtle">
            {meta}
          </Text>
        ) : null}
      </View>
      {state === "done" ? (
        <View accessibilityLabel={t("course.pill.done")} className="size-10 items-center justify-center rounded-full bg-ok-subtle">
          <Check size={20} color={colors.okStrong} strokeWidth={3} />
        </View>
      ) : (
        <ProgressRing value={pct} size={40} color={tint} accessibilityLabel={t("course.progressLabel", { pct })} />
      )}
    </Pressable>
  );
}
