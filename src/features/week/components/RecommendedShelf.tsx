import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react-native";
import { FlatList, View } from "react-native";
import { selectUserId, useAuthStore } from "@/features/auth";
import { CourseTile } from "@/features/home/components/CourseTile";
import { useMyCourses } from "@/features/my-learning/data";
import { colors, Text } from "@/shared/ui";
import { recordClick, useRecommendations, type RecommendedCourse } from "../recommendations";

function reasonText(t: TFunction<"week">, item: RecommendedCourse) {
  switch (item.reasonCode) {
    case "MATCHES_CATEGORY":
      if (!item.course.category?.name) return null;
      return item.goal
        ? t("recommend.reason.categoryForGoal", { category: item.course.category.name, goal: t(`recommend.goal.${item.goal}`) })
        : t("recommend.reason.category", { category: item.course.category.name });
    case "SIMILAR_TO_ENROLLED":
      return item.basedOnTitle ? t("recommend.reason.enrolled", { course: item.basedOnTitle }) : null;
    case "SIMILAR_TO_SAVED":
      return item.basedOnTitle ? t("recommend.reason.saved", { course: item.basedOnTitle }) : null;
    case "SIMILAR_TO_VIEWED":
      return item.basedOnTitle ? t("recommend.reason.viewed", { course: item.basedOnTitle }) : null;
    case "POPULAR":
      return t("recommend.reason.popular");
    default:
      return null;
  }
}

/** "Gợi ý cho bạn": a sideways shelf minus enrolled and own courses; renders nothing while loading, on error or when empty. */
export function RecommendedShelf({ shelf = false }: { /** the home's shelf: a section heading like its neighbours */ shelf?: boolean } = {}) {
  const { t } = useTranslation("week");
  const router = useRouter();
  const slate = useRecommendations();
  const mine = useMyCourses();
  const userId = useAuthStore(selectUserId);
  if (mine.isPending) return null;
  const owned = new Set((mine.data ?? []).map((c) => c.courseId));
  const items = (slate.data ?? []).filter((item) => !owned.has(item.course.id!) && !(userId && item.course.instructor?.id === userId)).slice(0, 6);
  if (!items.length) return null;

  return (
    <View className="gap-3">
      {shelf ? (
        <Text className="font-sans-extrabold text-lg">{t("recommend.shelfTitle")}</Text>
      ) : (
        <Text className="font-sans-extrabold text-[13px] tracking-widest text-fg-subtle">{t("recommend.title").toLocaleUpperCase()}</Text>
      )}
      <FlatList
        horizontal
        data={items}
        keyExtractor={(i) => i.course.id!}
        showsHorizontalScrollIndicator={false}
        ItemSeparatorComponent={() => <View className="w-3" />}
        // bleed to the screen edges while the first card still lines up with the content
        className="-mx-4"
        contentContainerClassName="px-4"
        renderItem={({ item }) => (
          <CourseTile
            course={item.course}
            note={(() => {
              const reason = reasonText(t, item);
              return reason ? (
                <View className="flex-row items-start gap-1.5">
                  <View className="mt-px">
                    <Sparkles size={14} color={colors.brand} />
                  </View>
                  <Text numberOfLines={2} className="flex-1 font-sans-semibold text-[12.5px] leading-snug text-fg-muted">
                    {reason}
                  </Text>
                </View>
              ) : null;
            })()}
            onPress={() => {
              recordClick(item);
              router.push(`/courses/${item.course.id}`);
            }}
          />
        )}
      />
    </View>
  );
}
