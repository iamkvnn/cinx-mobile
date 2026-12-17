import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { RefreshControl } from "react-native";
import { currentProfileQuery } from "@/features/auth";
import { TodayHero } from "@/features/my-learning/components/TodayHero";
import { pickHero, useMyCourses } from "@/features/my-learning/data";
import { Button, colors, ErrorState, Screen, Skeleton } from "@/shared/ui";
import { TodayPlan } from "./components/TodayPlan";
import { studyPlanKeys } from "@/shared/query/keys";

/** "Tuần của tôi": the study plan as cinx-web shows it under "Học tập" (its /week redirects there), on a stacked screen. */
export function WeekScreen() {
  const { t } = useTranslation(["week", "myLearning"]);
  const router = useRouter();
  const queryClient = useQueryClient();
  const profile = useQuery(currentProfileQuery);
  const courses = useMyCourses();
  const name = profile.data?.name?.trim().split(/\s+/).pop() ?? "";
  const all = courses.data ?? [];
  const hero = pickHero(all);
  const fallbackHero = <TodayHero course={hero.course} mode={hero.mode} name={name} />;

  return (
    <Screen
      largeTitle
      title={t("week:title")}
      refreshControl={<RefreshControl refreshing={false} tintColor={colors.brand} onRefresh={() => void queryClient.invalidateQueries({ queryKey: studyPlanKeys.all })} />}
    >
      {courses.isPending ? (
        <Skeleton className="h-60 w-full rounded-xl" />
      ) : courses.isError ? (
        <ErrorState onRetry={() => void courses.refetch()} message={t("myLearning:error.text")} />
      ) : (
        <TodayPlan
          name={name}
          courses={all}
          fallbackHero={fallbackHero}
          fallback={
            <>
              {fallbackHero}
              <Button variant="secondary" label={t("week:error.myLearning")} onPress={() => router.push("/learning")} />
            </>
          }
        />
      )}
    </Screen>
  );
}
