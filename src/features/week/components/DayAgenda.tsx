import { CalendarX, Check, CircleCheck, Coffee, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { LastActivity, PlanDay, PlanSession } from "@/shared/types/study-plan";
import { Badge, Button, colors, Hairline, Text } from "@/shared/ui";
import { dayMonth, secondsToClock, weekdayIndex } from "../dates";
import { LESSON_KIND_ICON } from "@/shared/lesson-kinds";

const ICON: Record<NonNullable<PlanSession["lessonType"]>, LucideIcon> = LESSON_KIND_ICON;

interface DayAgendaProps {
  day: PlanDay;
  isToday: boolean;
  /** The next session after today, for the rest and done variants. */
  next?: { date: string; session: PlanSession };
  last?: LastActivity | null;
  /** Right after "Hôm nay tôi bận". */
  busyMoved?: number;
  streak?: number;
  busyPending?: boolean;
  onBusy: () => void;
  onOpen: (session: { courseId: string; lessonId: string }) => void;
}

/** The selected day's sessions (cinx-web DayAgenda); the page's hero carries "Học tiếp", so today's next row is only marked. */
export function DayAgenda({ day, isToday, next, last, busyMoved, streak, busyPending, onBusy, onOpen }: DayAgendaProps) {
  const { t } = useTranslation("week");
  const long = t("week.weekdays", { returnObjects: true }) as string[];
  const heading = t(isToday ? "agenda.today" : "agenda.other", { weekday: long[weekdayIndex(day.date)], date: dayMonth(day.date) });
  const minutes = day.sessions.reduce((sum, s) => sum + s.minutes, 0);
  const courses = [...new Set(day.sessions.map((s) => s.courseTitle).filter(Boolean))];
  const primary = isToday ? day.sessions.find((s) => s.status === "PLANNED") : undefined;
  const restToday = isToday && busyMoved === undefined && (day.dayOff || !day.free) && day.sessions.length === 0;
  const doneToday = isToday && day.sessions.length > 0 && !primary;
  const showBusy = isToday && !restToday && !doneToday && busyMoved === undefined && Boolean(primary);

  const row = (session: PlanSession) => {
    const done = session.status === "DONE";
    const isPrimary = session === primary;
    const resume = isPrimary && last && last.lessonId === session.lessonId ? last : undefined;
    const left = resume?.remainingMinutes ?? session.minutes;
    const type = session.lessonType ?? "VIDEO";
    const Kind = ICON[type];
    const box = done ? "bg-pop" : type === "QUIZ" ? "bg-pop-subtle" : type === "ARTICLE" ? "bg-soft" : "bg-brand-subtle";
    const tint = done ? colors.onPop : type === "QUIZ" ? colors.onPop : type === "ARTICLE" ? colors.fgMuted : colors.brand;
    return (
      <Pressable
        key={`${session.lessonId}-${session.status}`}
        accessibilityRole="button"
        onPress={() => onOpen(session)}
        className={`min-h-[72px] flex-row items-center gap-3.5 px-5 py-3.5 ${isPrimary ? "bg-brand-subtle/50" : ""}`}
      >
        <View className={`size-11 items-center justify-center rounded-[14px] ${box}`}>{done ? <Check size={20} color={tint} /> : <Kind size={20} color={tint} />}</View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className={`font-sans-extrabold text-[15.5px] leading-snug ${done ? "text-fg-subtle line-through" : ""}`}>
            {session.lessonTitle}
          </Text>
          <Text numberOfLines={1} className="mt-1 font-sans-semibold text-[12.5px] text-fg-subtle">
            {[t(`agenda.types.${type}`), session.sectionTitle, resume?.positionSeconds ? t("agenda.resumeAt", { t: secondsToClock(resume.positionSeconds) }) : null].filter(Boolean).join(" · ")}
          </Text>
        </View>
        {isPrimary ? <Badge label={t("agenda.upNext", { m: left })} /> : <Text className="font-sans-bold text-[13px] text-fg-muted">{t("agenda.minutes", { m: session.minutes })}</Text>}
      </Pressable>
    );
  };

  const variant = (icon: ReactNode, title: string, text: string, ok: boolean, action?: ReactNode) => (
    <View className="flex-row flex-wrap items-center gap-4 px-5 py-6">
      <View className={`size-[52px] items-center justify-center rounded-2xl ${ok ? "bg-pop" : "bg-soft"}`}>{icon}</View>
      <View className="min-w-0 flex-1">
        <Text className="font-sans-extrabold text-[17px] leading-snug">{title}</Text>
        {text ? <Text className="mt-1 font-sans-semibold text-[13px] text-fg-subtle">{text}</Text> : null}
      </View>
      {action}
    </View>
  );
  const nextLink = next ? <Button variant="secondary" label={restToday ? t("rest.doNow") : t("done.more")} onPress={() => onOpen(next.session)} className="ml-[68px] basis-full self-start" /> : undefined;

  return (
    <View className="mt-5 overflow-hidden rounded-xl bg-surface">
      <View className="flex-row items-center gap-3 px-5 py-4">
        <View className="min-w-0 flex-1">
          <Text className="font-sans-extrabold text-lg leading-tight">{heading}</Text>
          {day.sessions.length > 0 ? (
            <Text className="font-sans-semibold text-[13px] text-fg-subtle">
              {courses.length === 1 ? t("agenda.subCourse", { n: day.sessions.length, m: minutes, course: courses[0] }) : t("agenda.sub", { n: day.sessions.length, m: minutes })}
            </Text>
          ) : null}
        </View>
        {showBusy ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t("agenda.busyHint")} disabled={busyPending} onPress={onBusy} className={`size-9 items-center justify-center rounded-lg bg-brand-subtle ${busyPending ? "opacity-60" : ""}`}>
            <CalendarX size={18} color={colors.brand} />
          </Pressable>
        ) : null}
      </View>
      <Hairline inset={17.5} end={17.5} />
      {restToday ? variant(<Coffee size={24} color={colors.fgMuted} />, t("rest.title"), next ? t("rest.next", { day: long[weekdayIndex(next.date)], title: next.session.lessonTitle, m: next.session.minutes }) : "", false, nextLink) : null}
      {isToday && busyMoved !== undefined ? variant(<CalendarX size={24} color={colors.fgMuted} />, t("busy.title", { n: busyMoved }), t("busy.text"), false) : null}
      {doneToday ? variant(<CircleCheck size={24} color={colors.onPop} />, t("done.title", { m: minutes }), streak ? t("done.streak", { n: streak }) : "", true, nextLink) : null}
      {!restToday && busyMoved === undefined
        ? day.sessions.map((session, i) => (
            <View key={`${session.lessonId}-${session.status}`}>
              {/* inset to the title: px-5 + size-11 + gap-3.5 (NativeWind rem is 14) */}
              {i > 0 ? <Hairline inset={68} end={17.5} /> : null}
              {row(session)}
            </View>
          ))
        : null}
      {!restToday && busyMoved === undefined && day.sessions.length === 0 ? <Text className="px-5 py-8 text-center font-sans-semibold text-sm text-fg-subtle">{t("agenda.empty")}</Text> : null}
    </View>
  );
}
