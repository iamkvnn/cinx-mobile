import { CirclePlay, ShoppingCart, X, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { LESSON_KIND_ICON } from "@/shared/lesson-kinds";
import { colors, Hairline, Text } from "@/shared/ui";
import type { DraftData, DraftStage } from "./draft-data";
import type { DraftActions } from "./use-draft-actions";

const TYPE_ICON: Record<string, LucideIcon> = LESSON_KIND_ICON;

interface Props {
  item: DraftStage;
  index: number;
  data: DraftData;
  actions: Pick<DraftActions, "removeCourse" | "removeLesson">;
}

/** One course of the draft: its position, its lessons with their length, and the remove buttons while the draft is editable. */
export function DraftStageCard({ item, index, data, actions }: Props) {
  const { t } = useTranslation("paths");
  const { info, owned, ownedIds, lessonOf, editable } = data;
  const { removeCourse, removeLesson } = actions;
  const course = info?.get(item.courseId);
  const isOwned = owned ? ownedIds.has(item.courseId) : true;
  const stageMinutes = item.lessons.reduce(
    (m, l) =>
      m + (lessonOf(item.courseId, l.lessonId)?.minutes ?? 10),
    0,
  );
  return (
    <View className="overflow-hidden rounded-xl bg-surface">
      <View className="flex-row items-center gap-2.5 px-3 py-2.5">
        <View className="size-7 items-center justify-center rounded-full bg-ink">
          <Text className="font-sans-extrabold text-xs text-white">
            {index + 1}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          className="flex-1 font-sans-extrabold text-sm"
        >
          {course?.title || "…"}
        </Text>
        {!isOwned ? (
          <ShoppingCart size={14} color={colors.warn} />
        ) : null}
        <Text className="font-sans-semibold text-xs text-fg-subtle">
          {t("ws.stageMeta", {
            lessons: item.lessons.length,
            minutes: stageMinutes,
          })}
        </Text>
        {editable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("ws.removeLesson")}
            hitSlop={6}
            onPress={() => void removeCourse(item.courseId)}
            className="size-8 items-center justify-center rounded-md active:bg-soft"
          >
            <X size={16} color={colors.fgMuted} />
          </Pressable>
        ) : null}
      </View>
      {item.lessons.map((l) => {
        const lesson = lessonOf(item.courseId, l.lessonId);
        const L = TYPE_ICON[lesson?.type ?? "VIDEO"] ?? CirclePlay;
        return (
          <View key={l.lessonId}>
            {/* inset to the lesson title: px-3 + the size-7 tile + gap-2.5 */}
            <Hairline inset={43.75} end={10.5} />
            <View className="min-h-14 flex-row items-center gap-2.5 px-3 py-2">
              <View className="size-7 items-center justify-center rounded-sm bg-soft">
                <L size={14} color={colors.fgMuted} />
              </View>
              <View className="min-w-0 flex-1">
                <Text
                  numberOfLines={1}
                  className="font-sans-semibold text-sm"
                >
                  {lesson?.title || "…"}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-sans-medium text-xs text-fg-subtle"
                >
                  {course?.title || ""}
                </Text>
              </View>
              {lesson ? (
                <Text className="font-sans-bold text-xs text-fg-subtle">
                  {lesson.minutes}′
                </Text>
              ) : null}
              {editable ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("ws.removeLesson")}
                  hitSlop={6}
                  onPress={() => void removeLesson(l.lessonId)}
                  className="size-8 items-center justify-center rounded-md active:bg-soft"
                >
                  <X size={16} color={colors.fgMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
