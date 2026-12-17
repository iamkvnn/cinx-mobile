import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, WifiOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { RefreshControl, View } from "react-native";

import { currentProfileQuery } from "@/features/auth";
import { myLearningKeys, pathStops, pickHero, useActivePath, useActivitySummary, useMyCourses, useStreak, useWeekPlan, weekGoal } from "@/features/my-learning/data";
import { TopBar } from "@/features/shell/TopBar";
import { useWidgetSync } from "@/widget/useWidgetSync";
import { RecommendedShelf } from "@/features/week/components/RecommendedShelf";
import { Button, colors, EmptyState, Screen, Skeleton } from "@/shared/ui";
import { NewCoursesShelf } from "./components/CourseShelf";
import { HillHero } from "./components/HillHero";
import { PathCard } from "./components/PathCard";
import { TodayList } from "./components/TodayList";
import { WeekGoalCard } from "./components/WeekGoalCard";
import { useNewCourses, useSky } from "./data";
import { rootKeys } from "@/shared/query/keys";

function HomeSkeleton() {
  return (
    <View className="gap-5">
      <Skeleton className="h-80 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </View>
  );
}

/** Home tab (cinx-web LearnerHomePage): the hill hero with the lesson to resume, today, the week, the path, what to learn next. */
export function HomeScreen() {
  const { t } = useTranslation(["learnerHome", "common"]);
  const queryClient = useQueryClient();
  const profile = useQuery(currentProfileQuery);
  const courses = useMyCourses();
  const plan = useWeekPlan();
  const summary = useActivitySummary();
  const path = useActivePath();
  const streak = useStreak();
  const fresh = useNewCourses();
  const sky = useSky();
  useWidgetSync(courses.data, streak.data ? (streak.data.currentStreak ?? 0) : null);
  const name = (profile.data?.name?.trim() ?? "").split(/\s+/).pop() ?? "";

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: rootKeys.myLearning });
    await queryClient.invalidateQueries({ queryKey: myLearningKeys.path });
    await queryClient.invalidateQueries({ queryKey: myLearningKeys.streak });
    await fresh.refetch();
  }

  let body;
  if (courses.isPending) {
    body = <HomeSkeleton />;
  } else if (courses.isError) {
    body = (
      <EmptyState
        lucide={WifiOff}
        title={t("learnerHome:error.title")}
        body={t("learnerHome:error.text")}
        action={<Button variant="tactile" icon={RefreshCw} label={t("common:state.retry")} loading={courses.isFetching} onPress={() => void courses.refetch()} className="mt-2" />}
      />
    );
  } else {
    const all = courses.data;
    const pick = pickHero(all);
    const stops = pathStops(path.data, all, plan.data);
    const days = summary.data?.days ?? [];
    const weekSeconds = summary.data ? days.reduce((sum, d) => sum + d.seconds, 0) : null;
    const studiedToday = summary.data ? Math.round((days.find((d) => d.date === plan.data?.today)?.seconds ?? 0) / 60) : null;
    const owned = new Set(all.map((c) => c.courseId));
    const isFresh = all.length === 0;
    const discover = (
      <>
        <RecommendedShelf shelf />
        <NewCoursesShelf skipIds={owned} />
      </>
    );
    const cards = (
      <>
        <TodayList plan={plan.data ?? null} studiedMinutes={studiedToday} />
        <WeekGoalCard days={days} today={plan.data?.today} weekSeconds={weekSeconds} goalMinutes={weekGoal(plan.data)} streak={streak.data ? (streak.data.currentStreak ?? 0) : null} />
        <PathCard path={path.data ?? null} stops={stops} plan={plan.data ?? null} />
      </>
    );
    // a learner with no course yet meets the courses first, as on the web
    body = (
      <>
        <HillHero pick={pick} name={name} sky={sky} fresh={isFresh} />
        {isFresh ? (
          <>
            {discover}
            {cards}
          </>
        ) : (
          <>
            {cards}
            {discover}
          </>
        )}
      </>
    );
  }

  return (
    <Screen
      top={<TopBar />}
      refreshControl={<RefreshControl refreshing={courses.isRefetching && !courses.isPending} tintColor={colors.brand} onRefresh={() => void refresh()} />}
    >
      {body}
    </Screen>
  );
}
