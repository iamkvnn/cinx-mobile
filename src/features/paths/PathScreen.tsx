import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, ChevronDown, CirclePlay, Clock, Ellipsis, Link2, Flag, Layers, Lock, Pencil, Play, RotateCcw, ShoppingCart, Share2, Target, Trash, Trophy, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { priceOf, useCartLines } from "@/features/cart/cart-data";
import { formatVnd } from "@/features/cart/format";
import { useWeekPlan } from "@/features/my-learning/data";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import { env } from "@/shared/config/env";
import { copyText, shareText } from "@/shared/lib/copy";
import type { LearningPathItemResponse, LearningPathResponse } from "@/shared/types";
import { Button, colors, EmptyState, ErrorState, Hairline, ListSkeleton, ProgressBar, Screen, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { GlassButton, PathHero } from "./PathHero";
import { minutesOf, nextLesson, parseServerDate, phasesOf, shortDate, splitTitle, stagesOf, useInvalidatePaths, usePath, weekOf, type Stage, type StageLesson } from "./data";
import { LESSON_KIND_ICON } from "@/shared/lesson-kinds";

const TYPE_ICON: Record<NonNullable<LearningPathItemResponse["lessonType"]>, LucideIcon> = LESSON_KIND_ICON;
const FIRST_ROWS = 8;

type Row = StageLesson & { course: string; locked: boolean };
type Group = { name: string; rows: Row[] };

/** One learning path, as cinx-web's phone page: the road scene, the next lesson, three facts and every lesson by phase. */
export function PathScreen() {
  const { t } = useTranslation("paths");
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = usePath(id);
  const invalidate = useInvalidatePaths();
  const plan = useWeekPlan().data;
  const cart = useCartLines();
  const path = query.data;
  const stages = useMemo(() => stagesOf(path?.items, t("timeline.untitled")), [path?.items, t]);
  const phases = phasesOf(path?.items);
  const next = useMemo(() => nextLesson(stages), [stages]);
  const [menu, setMenu] = useState(false);
  const [dropFailed, setDropFailed] = useState(false);

  const pathLink = `${env.webUrl}/learning-paths?path=${path?.id ?? id}`;
  const status = path?.status ?? "ACTIVE";
  const total = stages.reduce((n, s) => n + s.lessons.length, 0);
  const done = stages.reduce((n, s) => n + s.lessons.filter((l) => l.done).length, 0);
  const percent = total ? Math.round((done / total) * 100) : 0;
  const open = status === "ACTIVE" || status === "PENDING_PAYMENT";
  const pathPlan = plan && path && plan.source === "PATH" && (!plan.pathTitle || plan.pathTitle === path.title) ? plan : null;
  const finish = pathPlan?.finishDate ? shortDate(new Date(`${pathPlan.finishDate}T00:00:00`)) : null;
  const week = path ? weekOf(path, plan) : null;
  const completedAt = shortDate(parseServerDate(path?.completedAt));
  const droppedAt = shortDate(parseServerDate(path?.droppedAt));
  const hoursLeft = Math.max(1, Math.round(minutesOf(stages, true) / 60));
  const weekLessonsLeft = (pathPlan?.week.days ?? []).reduce((n, d) => n + d.sessions.filter((s) => s.status === "PLANNED").length, 0);

  const lockedCourses = [...new Set(stages.filter((s) => !s.entitled).map((s) => s.courseId))];
  const ownedTitles = [...new Set(stages.filter((s) => s.entitled).map((s) => s.courseTitle))];
  const courseTotal = new Set(stages.map((s) => s.courseId)).size;
  const lineOf = (courseId: string) => cart.data?.find((line) => line.courseId === courseId);
  const unpaid = lockedCourses.reduce((sum, courseId) => sum + (lineOf(courseId) ? priceOf(lineOf(courseId)!).price : 0), 0);

  const play = (lesson: StageLesson) => router.push({ pathname: "/learn/[courseId]", params: { courseId: lesson.courseId, lessonId: lesson.lessonId } });

  function confirmDrop() {
    if (!path) return;
    setMenu(false);
    Alert.alert(t("drop.title", { title: path.title }), t("drop.message"), [
      { text: t("drop.keep"), style: "cancel" },
      {
        text: t("drop.confirm"),
        style: "destructive",
        onPress: async () => {
          setDropFailed(false);
          try {
            await LearningPathApi.dropActiveLearningPath();
            await invalidate();
          } catch {
            setDropFailed(true);
          }
        },
      },
    ]);
  }

  const groups: Group[] = (() => {
    const byId = new Map<string, Row>(stages.flatMap((s) => s.lessons.map((l) => [l.lessonId, { ...l, course: s.courseTitle, locked: !s.entitled }] as const)));
    return phases
      ? phases.map((p) => ({ name: p.name, rows: p.lessons.map((l) => byId.get(l.lessonId)).filter((r): r is Row => Boolean(r)) }))
      : stages.map((s) => ({ name: s.courseTitle, rows: s.lessons.map((l) => byId.get(l.lessonId)!) }));
  })();

  const eyebrow =
    status === "PENDING_PAYMENT"
      ? t("eyebrow.pending", { count: lockedCourses.length })
      : status === "COMPLETED"
        ? completedAt ? t("eyebrow.completed", { date: completedAt }) : t("eyebrow.completedNoDate")
        : status === "DROPPED"
          ? droppedAt ? t("eyebrow.dropped", { date: droppedAt }) : t("eyebrow.droppedNoDate")
          : week ? t("eyebrow.active", week) : t("eyebrow.activeNoWeek");
  const EyebrowIcon = status === "PENDING_PAYMENT" ? Lock : status === "COMPLETED" ? Trophy : Flag;

  const facts: [string, string][] =
    status === "PENDING_PAYMENT"
      ? [
          [formatVnd(unpaid), t("facts.unlockCourses", { count: lockedCourses.length })],
          [t("facts.learnableCourses", { count: ownedTitles.length, total: courseTotal }), t("facts.learnableHint")],
          [finish ?? "—", t("facts.finishIfToday")],
        ]
      : status === "COMPLETED"
        ? [["100%", t("facts.percent", { done: total, total })], [`${Math.max(1, Math.round(minutesOf(stages) / 60))}`, t("facts.studied")], [completedAt ?? "—", t("facts.finish")]]
        : [[`${percent}%`, t("facts.percent", { done, total })], [t("facts.hoursLeft", { hours: hoursLeft }), t("facts.left")], [finish ?? "—", t("facts.finish")]];

  const finishLabel = status === "COMPLETED" ? (completedAt ? t("scene.finish", { date: completedAt }) : t("scene.finishNoDate")) : finish ? t("scene.finish", { date: finish }) : t("scene.finishNoDate");
  const nextPhase = phases && next ? phases.findIndex((p) => p.lessons.some((l) => l.lessonId === next.lesson.lessonId)) : -1;
  const goal = path?.description || (phases && next && nextPhase >= 0 ? t("scene.goalAt", { n: nextPhase + 1, total: phases.length, course: phases[nextPhase].name }) : "");
  const lastStage = stages[stages.length - 1];
  const rebuild = () => router.push({ pathname: "/paths/new", params: { start: "copy", path: path!.id! } });

  return (
    <Screen title={t("pageTitle")} scroll={false}>
      {query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} message={t("error.text")} />
      ) : query.isPending ? (
        <View className="p-4">
          <ListSkeleton rows={4} />
        </View>
      ) : !path ? (
        <EmptyState lucide={Layers} title={t("toast.notFound")} action={<Button variant="secondary" label={t("ws.back")} onPress={() => router.replace("/paths")} className="mt-2" />} />
      ) : (
        <ScrollView refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.brand} />} contentContainerClassName="pb-12">
          <PathHero
            eyebrow={eyebrow}
            icon={EyebrowIcon}
            amber={status === "PENDING_PAYMENT"}
            title={splitTitle(path.title ?? "")}
            goal={goal}
            finishLabel={finishLabel}
            actions={
              <>
                <GlassButton icon={Link2} label={t("header.share")} onPress={() => void copyText(pathLink, t("header.linkCopied"))} />
                <GlassButton icon={Share2} label={t("header.shareShort")} onPress={() => void shareText(`${path.title ?? ""}\n${pathLink}`.trim())} />
                {open ? (
                  <>
                    <GlassButton icon={Pencil} label={t("header.edit")} onPress={() => router.push({ pathname: "/paths/new", params: { start: "edit", path: path.id! } })} />
                    <GlassButton icon={Ellipsis} label={t("header.more")} onPress={() => setMenu(!menu)} />
                  </>
                ) : null}
              </>
            }
          >
            {menu ? (
              <View className="absolute right-4 top-20 z-10 w-60 rounded-2xl border border-line bg-surface p-1.5">
                <Pressable accessibilityRole="button" onPress={confirmDrop} className="min-h-11 flex-row items-center gap-2.5 rounded-xl px-3 active:bg-soft">
                  <Trash size={15} color={colors.bad} />
                  <Text className="font-sans-bold text-sm text-bad">{t("header.drop")}</Text>
                </Pressable>
              </View>
            ) : null}
          </PathHero>

          <View className="gap-4 px-4 pt-4">
            {dropFailed ? <Text className="font-sans-semibold text-xs text-bad">{t("drop.failed")}</Text> : null}

            {status === "PENDING_PAYMENT" ? (
              <NextCard
                k={t("next.unlockCourses", { count: lockedCourses.length })}
                hint={t("next.unlockHint", { count: lockedCourses.length })}
                covers={stages.filter((s) => !s.entitled).slice(0, 1).map((s) => s.cover)}
                title={stages.filter((s) => !s.entitled).map((s) => s.courseTitle).join(" · ")}
                meta={ownedTitles.length ? t("next.unlockTextCourses", { list: ownedTitles.join(", ") }) : ""}
                action={<Button variant="tactile" icon={ShoppingCart} label={t("next.pay", { count: lockedCourses.length })} onPress={() => router.push("/cart")} />}
                secondary={
                  next ? (
                    <Pressable accessibilityRole="button" onPress={() => play(next.lesson)} className="min-h-9 flex-row items-center gap-1.5">
                      <Play size={14} color={colors.brand} />
                      <Text numberOfLines={1} className="flex-1 font-sans-extrabold text-[13px] text-brand">
                        {t("next.studyFirstLesson", { lesson: next.lesson.title })}
                      </Text>
                    </Pressable>
                  ) : null
                }
              />
            ) : status === "COMPLETED" || status === "DROPPED" ? (
              <NextCard
                k={status === "COMPLETED" ? t("next.arrived") : eyebrow}
                hint=""
                covers={[lastStage?.cover ?? null]}
                title={path.title ?? ""}
                meta={t("facts.percent", { done, total })}
                action={
                  status === "COMPLETED" ? (
                    <Button variant="tactile" icon={Trophy} label={t("next.certificate")} onPress={() => router.push("/certificates")} />
                  ) : (
                    <Button variant="tactile" icon={RotateCcw} label={t("next.rebuildDropped")} onPress={rebuild} />
                  )
                }
                secondary={
                  status === "COMPLETED" ? (
                    <Pressable accessibilityRole="button" onPress={rebuild} className="min-h-9 flex-row items-center gap-1.5">
                      <RotateCcw size={14} color={colors.brand} />
                      <Text className="font-sans-extrabold text-[13px] text-brand">{t("next.rebuild")}</Text>
                    </Pressable>
                  ) : null
                }
              />
            ) : next ? (
              <NextCard
                k={done > 0 ? t("next.next") : t("next.first")}
                hint={done > 0 ? t("next.nextHint", { count: weekLessonsLeft }) : t("next.firstHint", { count: weekLessonsLeft })}
                covers={[stages[next.stage].cover]}
                title={next.lesson.title}
                meta={phases && nextPhase >= 0 ? t("next.lessonMetaPhase", { phase: phases[nextPhase].name, course: next.course, minutes: next.lesson.minutes }) : t("next.lessonMeta", { n: next.stage + 1, course: next.course, minutes: next.lesson.minutes })}
                action={<Button variant="tactile" icon={Play} label={done > 0 ? t("next.continue") : t("next.start")} onPress={() => play(next.lesson)} />}
              />
            ) : null}

            <View className="flex-row gap-2">
              {facts.map(([value, label], i) => (
                <View key={i} className="flex-1 rounded-lg border border-line bg-surface px-3 py-2.5">
                  <Text numberOfLines={1} className="font-sans-extrabold text-lg leading-6 tracking-tight">
                    {value}
                  </Text>
                  <Text numberOfLines={1} className="mt-0.5 font-sans-semibold text-xs text-fg-subtle">
                    {label}
                  </Text>
                </View>
              ))}
            </View>

            <Lessons
              groups={groups}
              title={t("timeline.title")}
              count={t("timeline.count", { lessons: total, stages: phases?.length ?? stages.length })}
              onPlay={open ? play : undefined}
              onOpenCourse={(courseId) => router.push(`/courses/${courseId}`)}
            />

            <SideBox icon={Layers} title={t("side.facts")}>
              <View className="gap-2.5">
                <Kv icon={Layers} label={t("side.lessons")} value={t("side.lessonsValue", { lessons: total, stages: phases?.length ?? stages.length })} />
                <Kv icon={Clock} label={status === "COMPLETED" ? t("side.studied") : open ? t("side.left") : t("side.total")} value={t("facts.hoursLeft", { hours: status === "COMPLETED" ? Math.max(1, Math.round(minutesOf(stages) / 60)) : hoursLeft })} />
                <Kv icon={Target} label={t("side.finish")} value={(status === "COMPLETED" ? completedAt : finish) ?? "—"} />
                <Kv
                  icon={ShoppingCart}
                  label={t("side.courses")}
                  value={lockedCourses.length ? t("side.ownedSome", { owned: new Set(stages.filter((s) => s.entitled).map((s) => s.courseId)).size, total: courseTotal }) : t("side.owned", { owned: courseTotal, total: courseTotal })}
                />
              </View>
            </SideBox>
            {open ? (
              <SideBox>
                <Pressable accessibilityRole="button" onPress={confirmDrop} className="min-h-10 flex-row items-center gap-2">
                  <Trash size={15} color={colors.bad} />
                  <Text className="font-sans-bold text-[13px] text-bad">{t("side.drop")}</Text>
                </Pressable>
              </SideBox>
            ) : null}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

function NextCard({ k, hint, covers, title, meta, action, secondary }: { k: string; hint: string; covers: (string | null)[]; title: string; meta: string; action: React.ReactNode; secondary?: React.ReactNode }) {
  return (
    <View className="gap-3 rounded-xl bg-surface p-3.5">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-sans-extrabold text-[11px] tracking-widest text-brand">{k}</Text>
        {hint ? (
          <Text numberOfLines={1} className="shrink font-sans-bold text-[11px] text-fg-subtle">
            {hint}
          </Text>
        ) : null}
      </View>
      <View className="flex-row items-center gap-3">
        {covers[0] ? <Image source={{ uri: covers[0] }} contentFit="cover" className="aspect-[8/5] w-20 rounded-[10px] bg-soft" /> : <View className="aspect-[8/5] w-20 rounded-[10px] bg-soft" />}
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="font-sans-extrabold text-[15px] leading-snug">
            {title}
          </Text>
          {meta ? (
            <Text numberOfLines={2} className="font-sans-semibold text-xs text-fg-subtle">
              {meta}
            </Text>
          ) : null}
        </View>
      </View>
      {action}
      {secondary}
    </View>
  );
}

function SideBox({ icon: L, title, children }: { icon?: LucideIcon; title?: string; children: React.ReactNode }) {
  return (
    <View className="rounded-xl bg-surface p-4">
      {title ? (
        <View className="mb-3 flex-row items-center gap-2">
          {L ? <L size={16} color={colors.brand} /> : null}
          <Text className="font-sans-extrabold text-[14.5px]">{title}</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

function Kv({ icon: L, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <View className="flex-row items-center gap-2.5">
      <L size={15} color={colors.brand} />
      <Text numberOfLines={1} className="flex-1 font-sans-semibold text-[13px] text-fg-muted">
        {label}
      </Text>
      <Text className="font-sans-extrabold text-[13px]">{value}</Text>
    </View>
  );
}

/** "Tất cả bài học": an accordion of the path's phases (course runs without phases), the current one open. */
function Lessons({ groups, title, count, onPlay, onOpenCourse }: { groups: Group[]; title: string; count: string; onPlay?: (lesson: StageLesson) => void; onOpenCourse: (courseId: string) => void }) {
  const { t } = useTranslation("paths");
  const here = groups.flatMap((g) => g.rows).find((r) => !r.done && !r.locked);
  const current = Math.max(0, groups.findIndex((g) => here !== undefined && g.rows.includes(here)));
  const [openItems, setOpenItems] = useState<Set<number>>(new Set([current]));
  const [full, setFull] = useState<Set<number>>(new Set());
  const toggle = (i: number) =>
    setOpenItems((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <View className="rounded-xl bg-surface px-4 pb-2 pt-4">
      <View className="flex-row items-baseline gap-2.5 px-1 pb-1">
        <Text className="font-sans-extrabold text-lg">{title}</Text>
        <Text className="font-sans-bold text-xs text-fg-subtle">{count}</Text>
      </View>
      {groups.map((g, i) => {
        const doneCount = g.rows.filter((r) => r.done).length;
        const all = doneCount === g.rows.length && g.rows.length > 0;
        const isOpen = openItems.has(i);
        const shown = full.has(i) || g.rows.length <= FIRST_ROWS + 2 ? g.rows : g.rows.slice(0, FIRST_ROWS);
        return (
          <View key={`p${i}`}>
            {/* inset to the phase name: px-1 + the size-8 dot + gap-3 */}
            {i > 0 ? <Hairline inset={42} end={3.5} /> : null}
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => toggle(i)} className="min-h-16 flex-row items-center gap-3 px-1 py-2">
              <View className={`size-8 items-center justify-center rounded-full ${all ? "bg-pop" : i === current ? "bg-brand" : "bg-soft"}`}>
                {all ? <Check size={16} color={colors.onPop} /> : <Text className={`font-sans-extrabold text-sm ${i === current ? "text-on-brand" : "text-fg-muted"}`}>{i + 1}</Text>}
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <View className="flex-row items-baseline gap-2">
                  <Text numberOfLines={1} className={`shrink font-sans-extrabold text-sm ${all ? "text-fg-muted" : ""}`}>
                    {g.name}
                  </Text>
                  <Text className="font-sans-semibold text-xs text-fg-subtle">{t("scene.lessons", { done: doneCount, total: g.rows.length })}</Text>
                </View>
                <ProgressBar value={g.rows.length ? doneCount / g.rows.length : 0} tone={all ? "ok" : "brand"} className="h-1.5" />
              </View>
              <ChevronDown size={18} color={colors.fgSubtle} style={{ transform: [{ rotate: isOpen ? "180deg" : "0deg" }] }} />
            </Pressable>
            {isOpen ? (
              <View className="gap-0.5 pb-2">
                {shown.map((r) => {
                  const L = TYPE_ICON[r.type ?? "VIDEO"] ?? CirclePlay;
                  const isHere = r === here;
                  return (
                    <Pressable
                      key={r.lessonId}
                      accessibilityRole="button"
                      onPress={() => (r.locked ? onOpenCourse(r.courseId) : onPlay?.(r))}
                      className={`min-h-12 flex-row items-center gap-3 rounded-md px-2 py-2 ${isHere ? "bg-brand-subtle" : ""}`}
                    >
                      <View className={`size-7 items-center justify-center rounded-full ${r.done ? "bg-pop" : isHere ? "bg-brand" : "bg-soft"}`}>
                        {r.done ? <Check size={14} color={colors.onPop} /> : r.locked ? <Lock size={14} color={colors.fgSubtle} /> : isHere ? <Play size={14} color={colors.white} /> : <L size={14} color={colors.fgSubtle} />}
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text numberOfLines={1} className={`font-sans text-sm ${isHere ? "font-sans-bold text-brand" : r.done ? "text-fg-subtle" : "font-sans-medium"}`}>
                          {r.title}
                        </Text>
                        <Text numberOfLines={1} className="font-sans-medium text-xs text-fg-subtle">
                          {r.course}
                        </Text>
                      </View>
                      {isHere && onPlay ? (
                        <View className="h-8 flex-row items-center gap-1 rounded-sm bg-brand px-3">
                          <Play size={12} color={colors.white} />
                          <Text className="font-sans-bold text-xs text-on-brand">{t("timeline.play", { minutes: r.minutes })}</Text>
                        </View>
                      ) : (
                        <Text className="font-sans-semibold text-xs text-fg-subtle">{t("timeline.minutes", { minutes: r.minutes })}</Text>
                      )}
                    </Pressable>
                  );
                })}
                {shown.length < g.rows.length ? (
                  <Button variant="link" size="sm" label={t("timelineV3.showAll", { n: g.rows.length })} onPress={() => setFull((prev) => new Set(prev).add(i))} className="ml-3 self-start" />
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export type { LearningPathResponse, Stage };
