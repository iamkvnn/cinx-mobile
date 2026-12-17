import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ChevronLeft, ChevronRight, Coffee, Flag, Play, SlidersHorizontal } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Band } from "@/features/my-learning/components/Band";
import { WeekCard } from "@/features/my-learning/components/WeekCard";
import { myLearningKeys, percentOf, useActivePath, useActivitySummary, useStreak } from "@/features/my-learning/data";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { toApiError } from "@/shared/api/errors";
import type { MyCourse } from "@/shared/types/my-learning";
import type { PlanSession, StudyPlan, UpsertStudyPlan } from "@/shared/types/study-plan";
import { Button, colors, Skeleton, Text } from "@/shared/ui";
import { addDays, dayMonth, fullDate } from "../dates";
import { usePlanPreview } from "../plan";
import { DayAgenda } from "./DayAgenda";
import { PlanSettingsSheet } from "./PlanSettingsSheet";
import { PlanSetupCard } from "./PlanSetupCard";
import { RecommendedShelf } from "./RecommendedShelf";
import { ReviewCard } from "./ReviewCard";
import { WeekStrip } from "./WeekStrip";
import { orNullOn404 } from "@/shared/query/course-queries";
import { learningKeys, studyPlanKeys } from "@/shared/query/keys";

const CURRENT = "current";

/** The first lesson still planned after today in this plan's week. */
function nextAfterToday(plan: StudyPlan): { date: string; session: PlanSession } | undefined {
  for (const day of plan.week.days) {
    if (day.date <= plan.today) continue;
    const session = day.sessions.find((s) => s.status === "PLANNED");
    if (session) return { date: day.date, session };
  }
  return undefined;
}

type Notice = { text: string; action?: { label: string; onPress: () => void } };

function NoticeBar({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3 rounded-lg bg-pop-subtle px-4 py-3">
      <Text className="flex-1 font-sans-semibold text-sm text-on-pop">{notice.text}</Text>
      {notice.action ? (
        <Pressable accessibilityRole="button" onPress={notice.action.onPress} hitSlop={8}>
          <Text className="font-sans-extrabold text-sm text-brand">{notice.action.label}</Text>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8}>
        <Text className="font-sans-bold text-sm text-fg-muted">×</Text>
      </Pressable>
    </View>
  );
}

/**
 * "Tuần của tôi" inside "Học tập" (cinx-web TodayPlan): one hero with the day's primary action, the week card, the strip
 * and the day's sessions; recommendations and review follow. Campus and the daily quiz stay on the web.
 */
export function TodayPlan({ name, courses, fallback, fallbackHero }: { name: string; courses: MyCourse[]; fallback: ReactNode; fallbackHero: ReactNode }) {
  const { t } = useTranslation(["myLearning", "week"]);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState<string | undefined>();
  const [selected, setSelected] = useState<string | undefined>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<{ date: string; moved: number } | null>(null);
  const [busyPending, setBusyPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const plan = useQuery({
    queryKey: studyPlanKeys.week(weekStart ?? CURRENT),
    queryFn: async ({ signal }) => (await StudyPlanApi.get(weekStart, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    placeholderData: (previous) => previous,
  });
  // the hero speaks for this week whichever week the strip shows; with nothing left this week it offers next week's first lesson
  const currentWeek = useQuery({
    queryKey: studyPlanKeys.week(CURRENT),
    queryFn: async ({ signal }) => (await StudyPlanApi.get(undefined, { signal })).data ?? null,
    enabled: weekStart !== undefined,
    retry: false,
  });
  const heroPlan = weekStart === undefined ? plan.data : currentWeek.data;
  const laterThisWeek = heroPlan ? nextAfterToday(heroPlan) : undefined;
  const following = heroPlan ? addDays(heroPlan.week.from, 7) : undefined;
  const nextWeek = useQuery({
    queryKey: studyPlanKeys.week(following),
    queryFn: async ({ signal }) => (await StudyPlanApi.get(following, { signal })).data ?? null,
    enabled: !!heroPlan && !laterThisWeek,
    retry: false,
  });
  const heroNext = laterThisWeek ?? (nextWeek.data ? nextAfterToday(nextWeek.data) : undefined);
  const noPlan = plan.isError && toApiError(plan.error)?.status === 404;
  const activePath = useActivePath();
  const last = useQuery({ queryKey: learningKeys.lastActivity(), queryFn: () => orNullOn404(() => StudyPlanApi.lastActivity()), retry: false });
  const streak = useStreak();
  const activity = useActivitySummary();
  const owned = courses.map((c) => ({ id: c.courseId, title: c.title }));

  async function save(value: UpsertStudyPlan) {
    setSaving(true);
    try {
      const saved = (await StudyPlanApi.save(value)).data;
      setWeekStart(undefined);
      setBusy(null);
      if (saved) queryClient.setQueryData(studyPlanKeys.week(CURRENT), saved);
      await queryClient.invalidateQueries({ queryKey: studyPlanKeys.all });
      void queryClient.invalidateQueries({ queryKey: myLearningKeys.plan });
      setSettingsOpen(false);
      setNotice({ text: t("week:toast.updated", { date: saved ? fullDate(saved.finishDate) : "" }) });
    } catch {
      setNotice({ text: t("week:toast.saveFailed") });
    } finally {
      setSaving(false);
    }
  }

  async function markBusy(current: StudyPlan) {
    setBusyPending(true);
    try {
      const result = (await StudyPlanApi.addDayOff(current.today)).data;
      if (!result) return;
      setBusy({ date: current.today, moved: result.moved });
      queryClient.setQueryData(studyPlanKeys.week(CURRENT), result.plan);
      void queryClient.invalidateQueries({ queryKey: myLearningKeys.plan });
      const undo = async () => {
        try {
          const restored = (await StudyPlanApi.removeDayOff(current.today)).data;
          if (restored) queryClient.setQueryData(studyPlanKeys.week(CURRENT), restored);
          setBusy(null);
          setNotice(null);
          void queryClient.invalidateQueries({ queryKey: myLearningKeys.plan });
        } catch {
          setNotice({ text: t("week:toast.busyFailed") });
        }
      };
      setNotice({ text: t("week:busy.title", { n: result.moved }), action: { label: t("week:busy.undo"), onPress: () => void undo() } });
    } catch {
      setNotice({ text: t("week:toast.busyFailed") });
    } finally {
      setBusyPending(false);
    }
  }

  function openSession(s: { courseId: string; lessonId: string }) {
    router.push({ pathname: "/learn/[courseId]", params: { courseId: s.courseId, lessonId: s.lessonId } });
  }

  if (plan.isPending) {
    return (
      <View className="gap-4">
        <Skeleton className="h-60 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
      </View>
    );
  }
  if (noPlan) {
    return (
      <View className="gap-4">
        {notice ? <NoticeBar notice={notice} onClose={() => setNotice(null)} /> : null}
        {fallbackHero}
        {/* the web keeps it in the side column with or without a plan; one column puts it before the long setup form */}
        <ReviewCard />
        <PlanSetupCard pathTitle={activePath.data?.title ?? null} courses={owned} saving={saving} onCreate={(value) => void save(value)} />
      </View>
    );
  }
  if (plan.isError || !plan.data) return <>{fallback}</>;

  const data = plan.data;
  const days = data.week.days;
  const today = data.today;
  const todayDay = days.find((d) => d.date === today);
  const shownDate = selected && days.some((d) => d.date === selected) ? selected : todayDay ? today : days[0].date;
  const shownDay = days.find((d) => d.date === shownDate)!;
  const studied = activity.data?.weekStart === data.week.from ? Object.fromEntries(activity.data.days.map((d) => [d.date, Math.round(d.seconds / 60)])) : undefined;
  const weekSeconds = activity.data ? activity.data.days.reduce((sum, d) => sum + d.seconds, 0) : null;
  const goalMinutes = days.reduce((sum, d) => sum + (d.free && !d.dayOff ? (d.capacityMinutes ?? 0) : 0), 0);
  const next = nextAfterToday(data);
  const settingsInitial: UpsertStudyPlan = { source: data.source, courseIds: data.source === "COURSES" ? data.courses.map((c) => c.courseId) : [], freeDays: data.freeDays, minutesPerDay: data.minutesPerDay };

  return (
    <View className="gap-4">
      {notice ? <NoticeBar notice={notice} onClose={() => setNotice(null)} /> : null}
      <PlanHero data={heroPlan ?? data} name={name} courses={courses} next={heroNext} onOpen={openSession} />
      <WeekCard weekSeconds={weekSeconds} goalMinutes={goalMinutes} days={[]} today={today} streak={streak.data ? (streak.data.currentStreak ?? 0) : null} />
      {/* the finish date belongs to the path when the plan follows one, otherwise to the plan's own settings */}
      <Pressable
        accessibilityRole="button"
        onPress={() => (data.source === "PATH" ? router.push("/paths") : setSettingsOpen(true))}
        className="flex-row items-center gap-2.5 rounded-lg bg-surface px-4 py-3 active:bg-soft"
      >
        <Flag size={16} color={colors.brand} />
        <Text className="flex-1 font-sans-semibold text-sm text-fg-muted">
          {t("myLearning:plan.finish", { date: fullDate(data.finishDate) })}
          {data.lateDays > 0 ? <Text className="font-sans-bold text-sm text-warn-strong"> · {t("myLearning:plan.finishLate", { n: data.lateDays })}</Text> : null}
        </Text>
        <ChevronRight size={16} color={colors.fgMuted} />
      </Pressable>

      <View className="mt-3 flex-row items-center gap-1.5">
        <Text className="flex-1 font-sans-extrabold text-xl tracking-tight">{t(todayDay ? "myLearning:plan.weekTitle" : "myLearning:plan.weekOther", { from: dayMonth(data.week.from), to: dayMonth(data.week.to) })}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("week:week.prev")} onPress={() => { setSelected(undefined); setWeekStart(addDays(data.week.from, -7)); }} className="size-9 items-center justify-center rounded-lg active:bg-soft">
          <ChevronLeft size={18} color={colors.fgMuted} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("week:week.next")} onPress={() => { setSelected(undefined); setWeekStart(addDays(data.week.from, 7)); }} className="size-9 items-center justify-center rounded-lg active:bg-soft">
          <ChevronRight size={18} color={colors.fgMuted} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("myLearning:plan.settings")} onPress={() => setSettingsOpen(true)} className="size-11 items-center justify-center rounded-xl bg-surface active:bg-soft">
          <SlidersHorizontal size={18} color={colors.fg} />
        </Pressable>
      </View>
      <View className={plan.isPlaceholderData ? "opacity-60" : ""}>
        <WeekStrip days={days} today={today} selected={shownDate} studied={studied} onSelect={setSelected} />
        <DayAgenda
          day={shownDay}
          isToday={shownDate === today}
          next={next}
          last={last.data}
          busyMoved={busy && shownDate === busy.date ? busy.moved : undefined}
          streak={streak.data?.currentStreak}
          busyPending={busyPending}
          onBusy={() => void markBusy(data)}
          onOpen={openSession}
        />
      </View>
      {data.lateDays > 0 && !busy ? <CatchUp data={data} initial={settingsInitial} saving={saving} onSave={(v) => void save(v)} /> : null}
      <RecommendedShelf />
      <ReviewCard />

      <PlanSettingsSheet
        key={JSON.stringify(settingsInitial)}
        open={settingsOpen}
        initial={settingsInitial}
        currentFinish={data.finishDate}
        pathTitle={activePath.data?.title ?? data.pathTitle}
        courses={owned}
        saving={saving}
        onClose={() => setSettingsOpen(false)}
        onSave={(value) => void save(value)}
      />
    </View>
  );
}

/** The dark hero of "Học tập", driven by today's plan: one primary action, a rest day included. */
function PlanHero({ data, name, courses, next, onOpen }: { data: StudyPlan; name: string; courses: MyCourse[]; next?: { date: string; session: PlanSession }; onOpen: (s: { courseId: string; lessonId: string }) => void }) {
  const { t } = useTranslation(["myLearning", "week"]);
  const todayDay = data.week.days.find((d) => d.date === data.today);
  const sessions = todayDay?.sessions ?? [];
  const planned = sessions.filter((s) => s.status === "PLANNED");
  const leftMinutes = planned.reduce((sum, s) => sum + s.minutes, 0);
  const rest = !todayDay || ((todayDay.dayOff || !todayDay.free) && sessions.length === 0);
  const done = !rest && sessions.length > 0 && planned.length === 0;
  // a rest day or a finished day still offers the next lesson, so the first screen always has one action
  const session = planned[0] ?? next?.session;
  const course = courses.find((c) => c.courseId === session?.courseId);
  const pct = course ? percentOf(course) : null;

  const eyebrow = rest ? t("plan.eyebrowRest") : done ? t("plan.eyebrowDone") : t("plan.eyebrowLeft", { done: sessions.length - planned.length, n: sessions.length, m: leftMinutes });
  const title = rest ? t("plan.restTitle", { name }) : done ? t("plan.doneTitle", { name }) : name ? t("hero.greeting", { name }) : t("hero.greetingNoName");
  const cta = rest ? t("plan.studyAhead") : done ? t("plan.studyMore") : t("hero.resume");

  return (
    <Band>
      <View className="gap-2.5 px-5 py-5">
        <Text className="font-sans-extrabold text-xs tracking-wide text-pop">{eyebrow}</Text>
        <Text className="font-sans-extrabold text-2xl leading-tight tracking-tight text-white">{title}</Text>
        {session ? (
          <>
            <Text className="mt-1 font-sans-extrabold text-lg leading-snug text-white">{session.lessonTitle}</Text>
            <Text className="font-sans-semibold text-sm leading-snug text-white/80">{[session.courseTitle, t("week:agenda.minutes", { m: session.minutes })].filter(Boolean).join(" · ")}</Text>
          </>
        ) : rest ? (
          <Text className="font-sans-semibold text-sm text-white/80">{t("plan.restText")}</Text>
        ) : null}
        <View className="flex-row flex-wrap items-center gap-x-3.5 gap-y-3 pt-2">
          {session ? <Button variant="pop" size="lg" icon={rest ? Coffee : Play} label={cta} onPress={() => onOpen(session)} /> : null}
          {!rest && sessions.length ? (
            <View accessible accessibilityLabel={eyebrow} className="flex-row items-center gap-1.5">
              {sessions.map((s) => (
                <View key={s.lessonId} className={`h-2 w-8 rounded-full ${s.status === "DONE" ? "bg-pop" : "bg-white/25"}`} />
              ))}
            </View>
          ) : null}
        </View>
        {pct != null ? <Text className="font-sans-bold text-xs text-white/70">{t("hero.progress", { pct, done: course!.completedItems, total: course!.totalItems })}</Text> : null}
      </View>
    </Band>
  );
}

/** Late: the two remedies as real buttons, each with the finish date it would give (from the plan preview). */
function CatchUp({ data, initial, saving, onSave }: { data: StudyPlan; initial: UpsertStudyPlan; saving: boolean; onSave: (value: UpsertStudyPlan) => void }) {
  const { t } = useTranslation(["myLearning", "week"]);
  const longDays = t("week:week.weekdays", { returnObjects: true }) as string[];
  const firstRestDay = [1, 2, 3, 4, 5, 6, 7].find((d) => !data.freeDays.includes(d));
  const raise: UpsertStudyPlan = { ...initial, minutesPerDay: Math.min(120, data.minutesPerDay + 10) };
  const addDay: UpsertStudyPlan = { ...initial, freeDays: firstRestDay ? [...data.freeDays, firstRestDay].sort() : data.freeDays };
  const raisePreview = usePlanPreview(raise, data.minutesPerDay < 120).preview;
  const dayPreview = usePlanPreview(addDay, Boolean(firstRestDay)).preview;
  const option = (label: string, value: UpsertStudyPlan, finish?: string) => (
    <Pressable accessibilityRole="button" disabled={saving} onPress={() => onSave(value)} className={`h-11 flex-row items-center justify-between gap-3 rounded-md border border-line bg-surface px-4 ${saving ? "opacity-50" : ""}`}>
      <Text className="font-sans-bold text-base">{label}</Text>
      {finish ? <Text className="font-sans-medium text-sm text-fg-muted">→ {dayMonth(finish)}</Text> : null}
    </Pressable>
  );
  return (
    <View accessibilityLiveRegion="polite" className="gap-3 rounded-xl bg-warn-subtle p-4">
      <View>
        <View className="flex-row items-center gap-2">
          <Flag size={16} color={colors.warn} />
          <Text className="font-sans-extrabold text-base text-warn-strong">{t("plan.catchUpTitle", { n: data.lateDays })}</Text>
        </View>
        <Text className="mt-0.5 font-sans-semibold text-sm text-fg-muted">{t("plan.catchUpPick")}</Text>
      </View>
      <View className="gap-2">
        {data.minutesPerDay < 120 ? option(t("week:late.raise", { m: raise.minutesPerDay }), raise, raisePreview?.finishDate) : null}
        {firstRestDay ? option(t("week:late.addDay", { day: longDays[firstRestDay - 1] }), addDay, dayPreview?.finishDate) : null}
      </View>
    </View>
  );
}
