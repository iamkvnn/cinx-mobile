import { useRouter } from "expo-router";
import { ArrowRight, Award, CalendarClock, Check, Clock, Play, Route, Star, type LucideIcon } from "lucide-react-native";
import { useEffect, useRef, type ComponentRef } from "react";
import Animated, { ReduceMotion, ZoomIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, ScrollView, Text as RNText, useWindowDimensions, View } from "react-native";
import { formatNumber } from "@/features/cart/format";
import type { CourseResponse } from "@/shared/types";
import type { FeaturedPath } from "@/shared/types/featured";
import { colors, ListGroup, ListItem } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { durationLabel } from "./course-model";
import { CourseCard, RoundImage } from "./CourseCard";
import { Gradient, INK_STOPS } from "./ink";
import { LESSON_KIND_ICON } from "@/shared/lesson-kinds";

/** A 40dp circle over the cover (dark glass), or bare once the compact bar is under it. */
export function RoundButton({ label, onPress, flat, selected, children }: { label: string; onPress: () => void; flat?: boolean; selected?: boolean; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      hitSlop={4}
      className="size-10 items-center justify-center rounded-full active:opacity-70"
      style={{ backgroundColor: flat ? "transparent" : "rgba(14,12,40,0.5)" }}
    >
      {children}
    </Pressable>
  );
}

/** The section tabs as a segmented strip; it scrolls sideways when the tabs outgrow the screen and follows the active one. */
export function TabStrip({ links, active, onPick }: { links: { id: string; label: string }[]; active: string; onPick: (id: string) => void }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const xs = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = xs.current[active];
    if (x != null) ref.current?.scrollTo({ x: Math.max(0, x - 48), animated: true });
  }, [active]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16 }}>
      <View accessibilityRole="tablist" className="flex-1 flex-row rounded-lg bg-soft p-[3px]">
        {links.map((l) => {
          const on = active === l.id;
          return (
            <Pressable
              key={l.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => onPick(l.id)}
              onLayout={(e) => {
                xs.current[l.id] = e.nativeEvent.layout.x;
              }}
              className="h-9 grow items-center justify-center rounded-md px-3.5"
              style={on ? { backgroundColor: colors.surface, shadowColor: colors.fg, shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 } : undefined}
            >
              <RNText numberOfLines={1} className="font-sans-bold text-sm" style={{ color: on ? colors.fg : colors.fgMuted }}>
                {l.label}
              </RNText>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** The cover: the course photo under the status bar with a play button for the intro video. */
export function Cover({ course, top, onPromo }: { course: CourseResponse; top: number; onPromo?: () => void }) {
  const { t } = useTranslation("course");
  const image = course.images?.[0]?.imageUrl;
  return (
    <View className="overflow-hidden" style={{ height: top + 250, backgroundColor: colors.ink }}>
      {image ? (
        // the cover grows into place as the page opens: the stand-in for a shared-element zoom
        <Animated.View pointerEvents="none" className="absolute inset-0" entering={ZoomIn.duration(380).withInitialValues({ transform: [{ scale: 0.82 }] }).reduceMotion(ReduceMotion.System)}>
          <Image source={{ uri: image }} className="size-full" contentFit="cover" />
        </Animated.View>
      ) : (
        <Gradient stops={INK_STOPS} from={[0.25, 0]} to={[0.75, 1]} />
      )}
      <Gradient stops={[[0, "#0e0c28", 0.55], [0.3, "#0e0c28", 0.05], [0.7, "#0e0c28", 0.05], [1, "#0e0c28", 0.5]]} />
      {onPromo ? (
        <View pointerEvents="box-none" className="absolute inset-0 items-center justify-center" style={{ paddingTop: top }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("hero.promo")} onPress={onPromo} className="items-center gap-2 active:opacity-80">
            <View className="size-16 items-center justify-center rounded-full bg-white/90">
              <Play size={26} color={colors.brand} fill={colors.brand} />
            </View>
            <View className="flex-row items-center gap-1.5 rounded-full px-3 py-1" style={{ backgroundColor: "rgba(14,12,40,0.55)" }}>
              <RNText className="font-sans-bold text-xs text-white">{t("hero.promo")}</RNText>
              {course.promoVideoDuration ? <RNText className="font-sans-semibold text-xs text-white/75">{clock(course.promoVideoDuration)}</RNText> : null}
            </View>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/** Under the cover: category and path chips, the title, the instructor, then rating, learners, length and certificate. */
export function Intro({ course, path, minutes, lessonCount, onPath }: { course: CourseResponse; path: FeaturedPath | null; minutes: number; lessonCount: number; onPath: () => void }) {
  const { t } = useTranslation("course");
  const router = useRouter();
  const step = path ? path.courses.findIndex((c) => c.id === course.id) + 1 : 0;
  const size = [durationLabel(t, minutes), lessonCount ? t("meta.lessons", { k: lessonCount }) : ""].filter(Boolean).join(" · ");
  return (
    <View className="-mt-6 rounded-t-[24px] bg-canvas px-4 pt-6">
      {course.category?.name || (path && step > 0) ? (
        <View className="flex-row flex-wrap items-center gap-2">
          {course.category?.name ? (
            <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/courses", params: { categoryId: course.category!.id } })} className="rounded-full bg-brand-subtle px-2.5 py-1">
              <RNText className="font-sans-bold text-xs text-brand">{course.category.name}</RNText>
            </Pressable>
          ) : null}
          {path && step > 0 ? (
            <Pressable accessibilityRole="button" onPress={onPath} className="flex-row items-center gap-1.5 rounded-full bg-pop-subtle px-2.5 py-1">
              <Route size={13} color={colors.onPop} />
              <RNText numberOfLines={1} className="shrink font-sans-bold text-xs text-on-pop">
                {t("pathChip", { n: step, N: path.courses.length, name: path.name })}
              </RNText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <RNText className="mt-3 font-sans-extrabold text-[26px] leading-[32px] tracking-[-0.5px] text-fg">{course.title}</RNText>

      {course.instructor?.name ? (
        <Pressable
          accessibilityRole="link"
          disabled={!course.instructor.id}
          onPress={() => router.push({ pathname: "/instructors/[id]", params: { id: course.instructor!.id! } })}
          className="mt-3.5 flex-row items-center gap-2.5 self-start"
        >
          <RoundImage uri={course.instructor.avatarUrl} size={32} />
          <RNText className="font-sans-bold text-sm text-fg">{course.instructor.name}</RNText>
          <RNText className="font-sans-semibold text-xs text-fg-subtle">· {t("meta.instructor")}</RNText>
        </Pressable>
      ) : null}

      <View className="mt-3 flex-row flex-wrap items-center gap-x-4 gap-y-1.5">
        {typeof course.rating === "number" && course.ratingCount ? (
          <View className="flex-row items-center gap-1.5">
            <Star size={15} color={colors.star} fill={colors.star} />
            <RNText className="font-sans-extrabold text-sm text-fg">{course.rating.toFixed(1)}</RNText>
            <RNText className="font-sans-semibold text-sm text-fg-subtle">{t("meta.ratings", { c: formatNumber(course.ratingCount) })}</RNText>
          </View>
        ) : null}
        {course.enrollmentCount ? <RNText className="font-sans-semibold text-sm text-fg-muted">{t("meta.learners", { n: formatNumber(course.enrollmentCount) })}</RNText> : null}
        {size ? (
          <View className="flex-row items-center gap-1.5">
            <Clock size={15} color={colors.fgSubtle} />
            <RNText className="font-sans-semibold text-sm text-fg-muted">{size}</RNText>
          </View>
        ) : null}
        {course.hasCertificate ? (
          <View className="flex-row items-center gap-1.5">
            <Award size={15} color={colors.okStrong} />
            <RNText className="font-sans-semibold text-sm text-ok-strong">{t("meta.cert")}</RNText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function clock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const KIND_LABEL = ["VIDEO", "ARTICLE", "QUIZ", "ASSIGNMENT", "LAB"] as const;

/** "Tổng quan": the promise, what the learner will be able to do as a check list, and what the course holds. */
export function Overview({ course, lessons, minutes, outcomes }: { course: CourseResponse; lessons: { kind: string }[]; minutes: number; outcomes: string[] }) {
  const { t } = useTranslation("course");
  const facts: { icon: LucideIcon; label: string }[] = [
    ...KIND_LABEL.map((kind) => ({ kind, n: lessons.filter((l) => l.kind === kind).length }))
      .filter((k) => k.n > 0)
      .map(({ kind, n }) => ({ icon: KIND_ICONS[kind], label: t(`journey.mix.${kind}`, { n }) })),
    ...(minutes ? [{ icon: Clock, label: durationLabel(t, minutes) }] : []),
    ...(course.hasCertificate ? [{ icon: Award, label: t("meta.cert") }] : []),
  ];
  return (
    <View className="gap-6">
      {course.description ? <RNText className="font-sans text-base leading-[24px] text-fg-muted">{course.description}</RNText> : null}
      {outcomes.length > 0 ? (
        // from the outcome's text: px-4 + the 24.5dp disc (size-7) + gap-3 (10.5)
        <ListGroup title={t("stage.outcomesTitle")} inset={49}>
          {outcomes.map((o) => (
            <View key={o} className="flex-row items-start gap-3 px-4 py-3">
              <View className="mt-px size-7 items-center justify-center rounded-full bg-ok-subtle">
                <Check size={15} color={colors.okStrong} strokeWidth={3} />
              </View>
              <RNText className="min-w-0 flex-1 font-sans-semibold text-base leading-[23px] text-fg">{o}</RNText>
            </View>
          ))}
        </ListGroup>
      ) : null}
      {facts.length > 0 ? (
        <ListGroup title={t("stage.includes")}>
          {facts.map(({ icon, label }) => (
            <ListItem key={label} icon={icon} label={label} />
          ))}
        </ListGroup>
      ) : null}
    </View>
  );
}

const KIND_ICONS: Record<string, LucideIcon> = LESSON_KIND_ICON;

/** "Nằm trong lộ trình": the course's path as a dark card; what the path is, where this course sits, three numbers, the next stop. */
export function PathSection({ course, path, onOpenPath, onOpenCourse }: { course: CourseResponse; path: FeaturedPath; onOpenPath: () => void; onOpenCourse: (id: string) => void }) {
  const { t } = useTranslation("course");
  const index = path.courses.findIndex((c) => c.id === course.id);
  const next = index >= 0 ? path.courses[index + 1] : undefined;
  const facts: { icon: LucideIcon; text: string }[] = [
    { icon: Route, text: `${path.courses.length} ${t("v4.statCourses")}` },
    { icon: CalendarClock, text: `${t("v4.statMonthsValue", { n: path.estimatedMonths })} ${t("v4.statMonths")}` },
    { icon: Clock, text: `${t("v4.statHoursValue", { n: path.hoursPerWeek })} ${t("v4.statHours")}` },
  ];
  return (
    <View className="overflow-hidden rounded-xl bg-ink p-5">
      <Gradient stops={[[0, colors.brandDepth], [0.6, colors.ink], [1, colors.ink]]} from={[0, 0]} to={[1, 1]} />
      <RNText className="font-sans-extrabold text-xs uppercase tracking-[0.6px] text-pop">{t("v4.pathEyebrow")}</RNText>
      <RNText className="mt-2 font-sans-extrabold text-2xl leading-[30px] tracking-[-0.4px] text-white">{path.name}</RNText>
      <RNText className="mt-2 font-sans text-base leading-[22px] text-white/70">{t("v4.pathMeta", { n: index + 1, N: path.courses.length })}</RNText>
      <Pressable accessibilityRole="link" onPress={onOpenPath} className="mt-4 min-h-6 flex-row items-center gap-1.5 self-start">
        <RNText className="font-sans-bold text-sm text-white">{t("v4.pathAll")}</RNText>
        <ArrowRight size={16} color={colors.white} />
      </Pressable>
      <View className="mt-6 gap-2.5">
        {facts.map(({ icon: I, text }) => (
          <View key={text} className="flex-row items-center gap-2.5">
            <I size={16} color={colors.pop} />
            <RNText className="font-sans-semibold text-sm text-white/85">{text}</RNText>
          </View>
        ))}
      </View>
      {next ? (
        <Pressable accessibilityRole="link" onPress={() => onOpenCourse(next.id)} className="mt-4 flex-row items-center gap-3 rounded-lg border border-white/10 bg-white/5 p-2.5 pr-4">
          {next.thumbnailUrl ? <Image source={{ uri: next.thumbnailUrl }} className="aspect-[4/3] w-14 rounded-md" contentFit="cover" /> : null}
          <View className="min-w-0 flex-1">
            <RNText className="font-sans-bold text-xs uppercase tracking-[0.5px] text-pop">{t("v4.nextStop", { n: index + 2 })}</RNText>
            <RNText numberOfLines={1} className="font-sans-bold text-sm text-white">
              {next.title}
            </RNText>
          </View>
          <ArrowRight size={16} color="rgba(255,255,255,0.6)" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A row of stacked course cards that scrolls sideways; the next card peeks at the edge (CourseRail). */
export function Related({ title, courses, owned }: { title: string; courses: CourseResponse[]; owned?: Set<string> }) {
  const { width } = useWindowDimensions();
  const card = Math.round(width * 0.8);
  return (
    <View className="pt-8">
      <RNText className="mb-3.5 px-4 font-sans-extrabold text-xl tracking-[-0.3px] text-fg">{title}</RNText>
      <FlatList
        horizontal
        data={courses}
        keyExtractor={(c, i) => c.id ?? String(i)}
        showsHorizontalScrollIndicator={false}
        snapToInterval={card + 12}
        decelerationRate="fast"
        contentContainerClassName="gap-3 px-4 pb-3 pt-1"
        renderItem={({ item }) => (
          <View style={{ width: card }}>
            <CourseCard course={item} variant="stacked" owned={Boolean(item.id && owned?.has(item.id))} />
          </View>
        )}
      />
    </View>
  );
}
