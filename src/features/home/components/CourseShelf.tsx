import { useRouter } from "expo-router";
import { RefreshCw } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { Button, Skeleton, Text } from "@/shared/ui";
import { useNewCourses } from "../data";
import { CourseTile } from "./CourseTile";
import { TextLink } from "./TextLink";

/** "Mới ra mắt": the catalog's newest courses, a row that scrolls sideways. */
export function NewCoursesShelf({ skipIds }: { skipIds: Set<string> }) {
  const { t } = useTranslation("learnerHome");
  const router = useRouter();
  const shelf = useNewCourses();
  const courses = (shelf.data ?? []).filter((c) => c.id && !skipIds.has(c.id)).slice(0, 4);
  if (shelf.isSuccess && !courses.length) return null;
  return (
    <View className="gap-3">
      <View className="flex-row items-baseline gap-3">
        <Text className="font-sans-extrabold text-lg">{t("shelf.new")}</Text>
        <TextLink label={t("shelf.seeAll")} onPress={() => router.push("/courses")} className="ml-auto" />
      </View>
      {shelf.isError ? (
        <View className="flex-row items-center gap-3 rounded-lg bg-surface px-4 py-3">
          <Text className="flex-1 font-sans-medium text-sm text-fg-muted">{t("shelf.error")}</Text>
          <Button variant="soft" size="sm" icon={RefreshCw} label={t("shelf.retry")} loading={shelf.isFetching} onPress={() => void shelf.refetch()} />
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-4 px-4 pb-3">
          {shelf.isPending
            ? [0, 1].map((i) => <Skeleton key={i} className="h-72 w-64 rounded-xl" />)
            : courses.map((course) => <CourseTile key={course.id} course={course} onPress={() => router.push(`/courses/${course.id}`)} />)}
        </ScrollView>
      )}
    </View>
  );
}
