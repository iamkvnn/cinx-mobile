import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { ArrowRight, BookOpen, CircleX, Layers, Pencil, Plus, Route as RouteIcon, Sparkles, Trophy, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useWeekPlan } from "@/features/my-learning/data";
import type { LearningPathResponse } from "@/shared/types";
import { colors, ErrorState, ListSkeleton, Screen, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { PathCover } from "./PathCover";
import { parseServerDate, relativeWhen, shortDate, useCourseInfo, useFeaturedPaths, usePathDrafts, usePaths, weekOf } from "./data";

type Filter = "all" | "active" | "drafts" | "history";

const FILTERS: Filter[] = ["all", "active", "drafts", "history"];
const WAYS: { key: "ai" | "template" | "manual"; icon: LucideIcon }[] = [
  { key: "ai", icon: Sparkles },
  { key: "template", icon: Layers },
  { key: "manual", icon: BookOpen },
];

const coverIds = (items: LearningPathResponse["items"]) => [...new Set((items ?? []).map((i) => i.courseThumbnailUrl).filter((u): u is string => Boolean(u)))].slice(0, 3);

/** The learner's learning paths as cinx-web's panel on a phone: filters, the current path, drafts and finished ones, and the three ways to start a new one. */
export function PathsScreen() {
  const { t } = useTranslation("paths");
  const router = useRouter();
  const paths = usePaths();
  const drafts = usePathDrafts();
  const featured = useFeaturedPaths();
  const plan = useWeekPlan().data;
  const [filter, setFilter] = useState<Filter>("all");

  const all = useMemo(() => paths.data ?? [], [paths.data]);
  const current = all.filter((p) => p.status === "ACTIVE" || p.status === "PENDING_PAYMENT");
  const history = all.filter((p) => p.status === "COMPLETED" || p.status === "DROPPED");
  const draftList = drafts.data ?? [];
  const draftCourses = useCourseInfo(draftList.flatMap((d) => d.payload.items.map((i) => i.courseId))).data;
  const loading = paths.isPending || drafts.isPending;
  const nothing = !loading && !all.length && !draftList.length;
  const show = (group: Filter) => filter === "all" || filter === group;
  const finish = plan?.source === "PATH" && plan.finishDate ? shortDate(new Date(`${plan.finishDate}T00:00:00`)) : null;
  const refresh = () => {
    void paths.refetch();
    void drafts.refetch();
  };
  const create = (way: "ai" | "template" | "manual") => router.push({ pathname: "/paths/new", params: { start: way } });
  const noMatch = filter !== "all" && ((filter === "active" && !current.length) || (filter === "drafts" && !draftList.length) || (filter === "history" && !history.length));

  return (
    <Screen
      title={t("pageTitle")}
      scroll={false}
      right={
        <Pressable accessibilityRole="button" accessibilityLabel={t("panel.new")} onPress={() => create("ai")} className="mr-2 size-9 items-center justify-center rounded-[11px] bg-brand active:bg-brand-hover">
          <Plus size={17} color={colors.white} />
        </Pressable>
      }
    >
      {paths.isError ? (
        <ErrorState onRetry={refresh} />
      ) : (
        <ScrollView refreshControl={<RefreshControl refreshing={paths.isRefetching || drafts.isRefetching} onRefresh={refresh} tintColor={colors.brand} />} contentContainerClassName="pb-10">
          {nothing ? null : (
            <View className="mx-4 mt-3 flex-row gap-[3px] rounded-xl bg-soft p-[3px]">
              {FILTERS.map((f) => (
                <Pressable
                  key={f}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: filter === f }}
                  onPress={() => setFilter(f)}
                  className={`h-8 flex-1 items-center justify-center rounded-[9px] px-1 ${filter === f ? "bg-surface" : ""}`}
                >
                  <Text numberOfLines={1} className={`font-sans-extrabold text-[11.5px] ${filter === f ? "text-fg" : "text-fg-muted"}`}>
                    {t(`panel.filters.${f}`)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <View className="px-2.5 pt-1">
            {loading ? (
              <View className="p-2">
                <ListSkeleton rows={4} />
              </View>
            ) : nothing ? (
              <View className="gap-4 px-1.5 pt-3">
                <View className="items-center gap-2 rounded-xl bg-surface px-5 py-8">
                  <View className="mb-1 size-14 items-center justify-center rounded-full bg-brand-subtle">
                    <RouteIcon size={26} color={colors.brand} />
                  </View>
                  <Text className="text-center font-sans-extrabold text-lg">{t("panel.emptyTitle")}</Text>
                  <Text className="font-sans text-center text-sm leading-5 text-fg-muted">{t("panel.emptyText")}</Text>
                </View>
                {featured.data?.length ? (
                  <View className="gap-3 rounded-xl bg-surface p-4">
                    <View className="gap-0.5">
                      <Text className="font-sans-extrabold text-[17px]">{t("empty.templates")}</Text>
                      <Text className="font-sans-bold text-xs text-fg-subtle">{t("empty.templatesHint")}</Text>
                    </View>
                    {featured.data.map((tpl) => (
                      <Pressable
                        key={tpl.id}
                        accessibilityRole="button"
                        onPress={() => router.push({ pathname: "/paths/new", params: { start: "template", template: tpl.id } })}
                        className="gap-2 rounded-[18px] border border-line p-3 active:bg-soft"
                      >
                        <View className="flex-row items-center gap-3">
                          {tpl.courses[0]?.thumbnailUrl ? <Image source={{ uri: tpl.courses[0].thumbnailUrl }} contentFit="cover" className="aspect-[16/10] w-[88px] rounded-[11px] bg-soft" /> : <View className="aspect-[16/10] w-[88px] rounded-[11px] bg-soft" />}
                          <View className="min-w-0 flex-1">
                            <Text numberOfLines={2} className="font-sans-extrabold text-[14.5px]">
                              {tpl.name}
                            </Text>
                            <Text className="font-sans-semibold text-xs text-fg-subtle">{t("empty.templateMeta", { courses: tpl.courses.length, months: tpl.estimatedMonths, hours: tpl.hoursPerWeek })}</Text>
                          </View>
                        </View>
                        <View className="flex-row items-center gap-1">
                          <Text className="font-sans-extrabold text-[13px] text-brand">{t("empty.useTemplate")}</Text>
                          <ArrowRight size={14} color={colors.brand} />
                        </View>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : (
              <>
                {show("active") && current.length ? <GroupLabel>{t("panel.groups.active")}</GroupLabel> : null}
                {show("active")
                  ? current.map((p) => (
                      <Item
                        key={p.id}
                        title={p.title || t("ws.untitled")}
                        cover={<PathCover covers={coverIds(p.items)} />}
                        meta={
                          p.status === "PENDING_PAYMENT" ? (
                            <Text numberOfLines={1} className="font-sans-semibold text-[11.5px] text-warn-strong">
                              {t("panel.row.pending", { count: new Set((p.items ?? []).map((i) => i.courseId)).size })}
                            </Text>
                          ) : (
                            <Meta>{weekOf(p, plan) && finish ? t("panel.row.active", { ...weekOf(p, plan)!, date: finish }) : t("panel.row.activeNoDate", { done: p.completedItems ?? 0, total: p.totalItems ?? 0 })}</Meta>
                          )
                        }
                        extra={
                          p.status === "ACTIVE" ? (
                            <View className="mt-1.5 flex-row items-center gap-2">
                              <View className="h-[5px] flex-1 overflow-hidden rounded-full bg-brand-subtle">
                                <View className="h-full rounded-full bg-brand" style={{ width: `${Math.round(p.currentProgress ?? 0)}%` }} />
                              </View>
                              <Text className="font-sans-extrabold text-[11px] text-brand">{Math.round(p.currentProgress ?? 0)}%</Text>
                            </View>
                          ) : null
                        }
                        onPress={() => router.push(`/paths/${p.id}`)}
                      />
                    ))
                  : null}
                {show("drafts") && draftList.length ? <GroupLabel>{t("panel.groups.drafts", { count: draftList.length })}</GroupLabel> : null}
                {show("drafts")
                  ? draftList.map((d) => (
                      <Item
                        key={d.id}
                        title={d.payload.title || t("ws.untitled")}
                        cover={<PathCover covers={[...new Set(d.payload.items.map((i) => draftCourses?.get(i.courseId)?.cover ?? null))].slice(0, 2)} variant="draft" />}
                        meta={
                          <View className="flex-row items-center gap-1.5">
                            {d.origin === "ASSISTANT" ? <Sparkles size={12} color={colors.fgSubtle} /> : <Pencil size={12} color={colors.fgSubtle} />}
                            <Meta>{t(d.origin === "ASSISTANT" ? "panel.row.draftAi" : "panel.row.draftManual", { count: d.payload.items.length, when: relativeWhen(d.createdAt, t) })}</Meta>
                          </View>
                        }
                        onPress={() => router.push(`/paths/draft/${d.sessionId}`)}
                      />
                    ))
                  : null}
                {show("history") && history.length ? <GroupLabel>{t("panel.groups.history", { count: history.length })}</GroupLabel> : null}
                {show("history")
                  ? history.map((p) => <HistoryItem key={p.id} path={p} onPress={() => router.push(`/paths/${p.id}`)} />)
                  : null}
                {noMatch ? <Text className="mx-2 mt-4 font-sans-semibold text-[12.5px] text-fg-muted">{t("panel.noMatch")}</Text> : null}
              </>
            )}
          </View>

          <View className="mx-4 mt-4 gap-1.5 border-t border-line pt-3">
            <Text className="px-1 pb-0.5 font-sans-extrabold text-[10.5px] tracking-widest text-fg-subtle">{t("panel.groups.create")}</Text>
            {WAYS.map(({ key, icon: L }) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                onPress={() => create(key)}
                className={`min-h-11 flex-row items-center gap-2.5 rounded-xl px-3 py-2.5 ${key === "ai" ? "bg-brand-subtle" : "border border-line active:bg-soft"}`}
              >
                <L size={15} color={colors.brand} />
                <Text numberOfLines={1} className={`flex-1 font-sans-bold text-[13px] ${key === "ai" ? "text-brand" : ""}`}>
                  {t(`ways.${key}.title`)}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

function GroupLabel({ children }: { children: string }) {
  return <Text className="mx-2 mb-1.5 mt-3.5 font-sans-extrabold text-[10.5px] tracking-widest text-fg-subtle">{children}</Text>;
}

function Meta({ children }: { children: string }) {
  return (
    <Text numberOfLines={1} className="shrink font-sans-semibold text-[11.5px] text-fg-subtle">
      {children}
    </Text>
  );
}

function Item({ title, cover, meta, extra, onPress }: { title: string; cover: React.ReactNode; meta: React.ReactNode; extra?: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="flex-row items-center gap-3 rounded-2xl p-2 active:bg-soft">
      {cover}
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-sans-extrabold text-[13.5px] leading-snug">
          {title}
        </Text>
        <View className="mt-0.5">{meta}</View>
        {extra}
      </View>
    </Pressable>
  );
}

function HistoryItem({ path, onPress }: { path: LearningPathResponse; onPress: () => void }) {
  const { t } = useTranslation("paths");
  const completed = path.status === "COMPLETED";
  const date = shortDate(parseServerDate(completed ? path.completedAt : path.droppedAt));
  const percent = Math.round(path.currentProgress ?? 0);
  const Mark = completed ? Trophy : CircleX;
  return (
    <Item
      title={path.title || t("ws.untitled")}
      cover={<PathCover covers={coverIds(path.items)} variant={completed ? "completed" : "dropped"} />}
      meta={
        <View className="flex-row items-center gap-1.5">
          <Mark size={12} color={colors.fgSubtle} />
          <Meta>
            {completed
              ? date ? t("panel.row.completed", { date }) : t("panel.row.completedNoDate")
              : date ? t("panel.row.droppedOn", { percent, date }) : t("panel.row.dropped", { percent })}
          </Meta>
        </View>
      }
      onPress={onPress}
    />
  );
}
