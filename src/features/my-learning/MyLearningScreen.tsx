import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Award, ChevronDown, RefreshCw, Search, WifiOff } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, RefreshControl, Text as RNText, useWindowDimensions, View } from "react-native";

import { currentProfileQuery } from "@/features/auth";
import { TopBar } from "@/features/shell/TopBar";
import { TodayPlan } from "@/features/week/components/TodayPlan";
import { Button, colors, EmptyState, Hairline, ListGroup, ListItem, ListSkeleton, Screen, Segmented, Skeleton, Text } from "@/shared/ui";
import { CertificateShelf } from "./components/CertificateShelf";
import { ContinueCard } from "./components/ContinueCard";
import { CourseRow, COURSE_ROW_INSET } from "./components/CourseRow";
import { CourseTile } from "./components/CourseTile";
import { EmptyLibrary } from "./components/EmptyLibrary";
import { HabitStrip } from "./components/HabitStrip";
import { StudyHeatmap } from "./components/StudyHeatmap";
import { WeekRecapChip } from "./components/WeekRecap";
import { LibraryBar, type LibraryFilter } from "./components/LibraryBar";
import { TodayHero } from "./components/TodayHero";
import { WeekCard } from "./components/WeekCard";
import { RecommendedShelf } from "@/features/week/components/RecommendedShelf";
import { localToday, matches, myLearningKeys, pathSteps, pickHero, sortCourses, stateOf, useActivePath, useActivitySummary, useMyCourses, useStreak, useWeekPlan, weekGoal, type LibrarySort } from "./data";
import i18n from "@/shared/i18n";
import { studyPlanKeys } from "@/shared/query/keys";

const PAGE = 12;
type View_ = "today" | "courses" | "achievements";

/** Mon to Sun of the current week with no time, while the summary is unavailable. */
function weekDays() {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, seconds: 0 };
  });
}

/** "Học tập" tab (cinx-web MyLearningPage): three short views, today, the courses, the achievements. */
export function MyLearningScreen() {
  const { t } = useTranslation(["myLearning", "common", "mLearn"]);
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(params.view === "courses" ? "courses" : params.view === "achievements" ? "achievements" : "today");
  const [tab, setTab] = useState<LibraryFilter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<LibrarySort>("recent");
  const [layout, setLayout] = useState<"grid" | "list">("list");
  const { width } = useWindowDimensions();
  const [limit, setLimit] = useState(PAGE);
  // a link into a view (the home's "Xem thành tích") while the tab is already open
  const [seen, setSeen] = useState(params.view);
  if (seen !== params.view) {
    setSeen(params.view);
    if (params.view === "courses" || params.view === "achievements" || params.view === "today") setView(params.view);
  }

  const profile = useQuery(currentProfileQuery);
  const courses = useMyCourses();
  const summary = useActivitySummary();
  const plan = useWeekPlan();
  const path = useActivePath();
  const streak = useStreak();

  const all = useMemo(() => courses.data ?? [], [courses.data]);
  const steps = useMemo(() => pathSteps(path.data), [path.data]);
  const counts = useMemo(() => {
    const c: Record<LibraryFilter, number> = { all: all.length, doing: 0, new: 0, done: 0 };
    for (const course of all) c[stateOf(course)]++;
    return c;
  }, [all]);
  const certificates = all.filter((c) => c.certificate).length;
  const fullName = profile.data?.name?.trim() ?? "";
  const givenName = fullName.split(/\s+/).pop() ?? "";

  let body;
  if (courses.isPending) {
    body = (
      <>
        <Skeleton className="h-60 w-full rounded-xl" />
        <ListSkeleton rows={3} />
      </>
    );
  } else if (courses.isError) {
    body = (
      <EmptyState
        lucide={WifiOff}
        title={t("myLearning:error.title")}
        body={t("myLearning:error.text")}
        action={
          <View className="mt-2 w-full gap-2">
            <Button variant="tactile" icon={RefreshCw} label={t("common:state.retry")} loading={courses.isFetching} onPress={() => void courses.refetch()} />
            <Button variant="secondary" label={t("myLearning:error.explore")} onPress={() => router.push("/courses")} />
          </View>
        }
      />
    );
  } else if (all.length === 0) {
    body = (
      <>
        <EmptyLibrary name={givenName} />
        <RecommendedShelf />
      </>
    );
  } else {
    const hero = pickHero(all);
    const goalMinutes = weekGoal(plan.data);
    const days = summary.data?.days ?? weekDays();
    const weekSeconds = summary.data ? summary.data.days.reduce((sum, d) => sum + d.seconds, 0) : null;
    const top = (
      <>
        <TodayHero course={hero.course} mode={hero.mode} name={givenName} />
        <WeekCard weekSeconds={weekSeconds} goalMinutes={plan.isPending ? null : goalMinutes} days={days} today={localToday()} streak={streak.data ? (streak.data.currentStreak ?? 0) : null} />
      </>
    );

    if (view === "today") {
      body = <TodayPlan name={givenName} courses={all} fallback={top} fallbackHero={<TodayHero course={hero.course} mode={hero.mode} name={givenName} />} />;
    } else if (view === "courses") {
      const filtered = sortCourses(all.filter((c) => (tab === "all" || stateOf(c) === tab) && matches(c, query)), sort, i18n.language);
      const shown = filtered.slice(0, limit);
      const resume = tab === "all" && !query.trim() && hero.course ? { course: hero.course, mode: hero.mode as "resume" | "start" } : null;
      const tile = Math.floor((width - 28 - 10.5) / 2);
      body = (
        <>
          {resume ? <ContinueCard course={resume.course} mode={resume.mode} /> : null}
          {certificates > 0 ? (
            <ListGroup>
              <ListItem icon={Award} label={t("myLearning:library.tabs.certificates")} detail={String(certificates)} onPress={() => router.push("/certificates")} />
            </ListGroup>
          ) : null}
          <LibraryBar
            tab={tab}
            onTab={(next) => { setTab(next); setLimit(PAGE); }}
            total={filtered.length}
            query={query}
            onQuery={(q) => { setQuery(q); setLimit(PAGE); }}
            sort={sort}
            onSort={(s) => { setSort(s); setLimit(PAGE); }}
            view={layout}
            onView={setLayout}
          />
          {filtered.length === 0 ? (
            query.trim() ? (
              <EmptyState
                lucide={Search}
                title={t("myLearning:noMatch.title", { q: query.trim() })}
                body={t("myLearning:noMatch.text")}
                action={
                  <View className="mt-2 w-full gap-2">
                    <Button variant="secondary" label={t("myLearning:noMatch.clear")} onPress={() => setQuery("")} />
                    <Button variant="tactile" icon={Search} label={t("myLearning:noMatch.explore", { q: query.trim() })} onPress={() => router.push({ pathname: "/courses", params: { query: query.trim() } })} />
                  </View>
                }
              />
            ) : (
              <View className="rounded-xl bg-surface px-4 py-12">
                <Text className="text-center font-sans-bold text-sm text-fg-muted">{t("myLearning:noMatch.filter")}</Text>
              </View>
            )
          ) : layout === "grid" ? (
            <View className="flex-row flex-wrap gap-x-[10.5px] gap-y-4">
              {shown.map((course) => (
                <CourseTile key={course.courseId} course={course} pathStep={steps.get(course.courseId)} width={tile} />
              ))}
            </View>
          ) : (
            <View className="overflow-hidden rounded-xl bg-surface">
              {shown.map((course, i) => (
                <View key={course.courseId}>
                  {i > 0 ? <Hairline inset={COURSE_ROW_INSET} /> : null}
                  <CourseRow course={course} pathStep={steps.get(course.courseId)} />
                </View>
              ))}
            </View>
          )}
          {filtered.length > limit ? (
            <Pressable accessibilityRole="button" onPress={() => setLimit(limit + PAGE)} className="h-[42px] flex-row items-center justify-center gap-[7px] self-center rounded-[13px] border-[1.5px] border-line-strong bg-surface px-[18px]">
              <RNText className="font-sans-extrabold text-[13.5px] text-fg">{t("myLearning:library.more", { n: Math.min(PAGE, filtered.length - limit) })}</RNText>
              <ChevronDown size={15} color={colors.fg} />
            </Pressable>
          ) : null}
        </>
      );
    } else {
      body = (
        <>
          <WeekRecapChip data={{ days, lessons: plan.data ? plan.data.week.days.reduce((sum, d) => sum + d.sessions.filter((x) => x.status === "DONE").length, 0) : null, streak: streak.data ? (streak.data.currentStreak ?? 0) : null, course: all.find((c) => c.lastActivityAt) ?? all[0] }} />
          <Text className="mt-4 font-sans-extrabold text-[22px] leading-tight tracking-tight">{t("myLearning:habits.title")}</Text>
          <HabitStrip streak={streak.data ? (streak.data.currentStreak ?? 0) : null} longest={streak.data ? (streak.data.highestStreak ?? 0) : null} totalSeconds={summary.data?.totalSeconds ?? null} done={counts.done} />
          <StudyHeatmap days={days} />
          <CertificateShelf courses={all} learnerName={fullName} />
        </>
      );
    }
  }

  const tabs: { key: View_; label: string }[] = [
    { key: "today", label: t("myLearning:views.today") },
    { key: "courses", label: t("myLearning:views.courses", { n: counts.all }) },
    { key: "achievements", label: t("myLearning:views.achievements") },
  ];
  const showTabs = courses.isSuccess && all.length > 0;

  return (
    <Screen
      top={<TopBar />}
      stickyHeaderIndices={showTabs ? [0] : undefined}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={courses.isRefetching && !courses.isPending}
          tintColor={colors.brand}
          onRefresh={() => {
            void queryClient.invalidateQueries({ queryKey: myLearningKeys.courses });
            void queryClient.invalidateQueries({ queryKey: studyPlanKeys.all });
          }}
        />
      }
    >
      {showTabs ? (
        <View className="-mx-4 -mt-4 bg-canvas px-4 pb-2 pt-2">
          <Segmented value={view} onChange={setView} options={tabs.map((tabItem) => ({ value: tabItem.key, label: tabItem.label }))} accessibilityLabel={t("myLearning:title")} />
        </View>
      ) : null}
      {body}
    </Screen>
  );
}
