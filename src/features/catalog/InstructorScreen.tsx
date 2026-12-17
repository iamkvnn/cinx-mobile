import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { BadgeCheck, BookOpen, CalendarDays, ChevronDown, GraduationCap, Info, LayoutGrid, Link2, List, RefreshCw, Share2, ShoppingCart, Star, UserX, Users, WifiOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text as RNText, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useCartCount } from "@/features/cart/cart-data";
import { formatNumber } from "@/features/cart/format";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { InstructorPublicApi } from "@/shared/api/endpoints/instructor-public-api";
import { toApiError } from "@/shared/api/errors";
import { env } from "@/shared/config/env";
import { copyText, shareText } from "@/shared/lib/copy";
import type { InstructorPublicResponse } from "@/shared/types";
import { Button, colors, EmptyState, IconButton, ListSkeleton, Screen } from "@/shared/ui";
import { SORT_LABEL, type CatalogSort } from "./catalog-model";
import { CourseCard, RoundImage } from "./CourseCard";
import { useEnrolledIds } from "./enrolled";
import { Gradient } from "./ink";
import { SortSheet } from "./SortSheet";
import { instructorKeys } from "@/shared/query/keys";

const PAGE_SIZE = 12;

type Tab = "courses" | "about";
type Row = { k: "tabs" } | { k: "chips" } | { k: "bar" } | { k: "about" } | { k: "course"; id: string; index: number } | { k: "state" };

/** `yyyy-MM-dd` to `MM/yyyy`. */
function monthYear(date?: string | null) {
  return date && /^\d{4}-\d{2}/.test(date) ? `${date.slice(5, 7)}/${date.slice(0, 4)}` : null;
}

/** The bio's first sentence, as the one-line headline under the name. */
function headline(bio?: string | null) {
  const text = (bio ?? "").trim().split(/\n/)[0] ?? "";
  const end = text.search(/[.!?](\s|$)/);
  return end > 0 ? text.slice(0, end + 1) : text;
}

/** The public page of a verified instructor (cinx-web InstructorPublicRoute): the profile card, a pinned bar of tabs, then courses or the bio. */
export function InstructorScreen() {
  const { id: instructorId = "" } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation(["mShop", "catalog", "common", "mEngage"]);
  const router = useRouter();
  const cartCount = useCartCount().data ?? 0;
  const [tab, setTab] = useState<Tab>("courses");
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [sort, setSort] = useState<CatalogSort>("enrollmentCount,desc");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sortOpen, setSortOpen] = useState(false);
  const [cardH, setCardH] = useState(0);
  const [pinned, setPinned] = useState(false);

  const profile = useQuery({
    queryKey: instructorKeys.one(instructorId),
    queryFn: async ({ signal }) => (await InstructorPublicApi.getInstructor(instructorId, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    staleTime: 5 * 60_000,
    enabled: Boolean(instructorId),
  });
  const found = profile.data ?? null;
  const hasCourses = (found?.publishedCourseCount ?? 0) > 0;
  const courses = useInfiniteQuery({
    queryKey: instructorKeys.courses(instructorId, categoryId, sort),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      CourseApi.getAllCourses({ instructorId, categoryId, page: pageParam, size: PAGE_SIZE, sort: sortJson(sort) }, { signal }),
    getNextPageParam: (last, _all, page) => (page < (last.meta?.totalPages ?? 1) ? page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled: Boolean(instructorId) && hasCourses && tab === "courses",
  });
  const enrolled = useEnrolledIds();
  const cart = <IconButton icon={ShoppingCart} label={t("common:nav.cart")} badge={cartCount} onPress={() => router.push("/cart")} />;
  const title = found?.name ?? t("mShop:instructor.tabs.label");

  if (profile.isPending) {
    return (
      <Screen title={title} right={cart}>
        <ListSkeleton rows={3} />
      </Screen>
    );
  }
  const notFound = (profile.isError && toApiError(profile.error)?.status === 404) || (profile.isSuccess && !found);
  if (notFound) {
    return (
      <Screen title={title} right={cart}>
        <EmptyState
          lucide={UserX}
          title={t("mShop:instructor.notfound.title")}
          body={t("mShop:instructor.notfound.text")}
          action={<Button variant="tactile" className="mt-2" label={t("mShop:instructor.notfound.explore")} onPress={() => router.replace("/courses")} />}
        />
      </Screen>
    );
  }
  if (profile.isError || !found) {
    return (
      <Screen title={title} right={cart}>
        <EmptyState
          lucide={WifiOff}
          title={t("mShop:instructor.error.title")}
          body={t("mShop:instructor.error.text")}
          action={
            <View className="mt-2 gap-2">
              <Button variant="tactile" icon={RefreshCw} label={t("common:state.retry")} loading={profile.isFetching} onPress={() => void profile.refetch()} />
              <Button variant="secondary" label={t("mShop:instructor.error.explore")} onPress={() => router.replace("/courses")} />
            </View>
          }
        />
      </Screen>
    );
  }

  const list = courses.data?.pages.flatMap((p) => p.data ?? []) ?? [];
  const byId = new Map(list.map((c) => [c.id, c]));
  const rows: Row[] = [{ k: "tabs" }];
  if (tab === "about") rows.push({ k: "about" });
  else if (!hasCourses) rows.push({ k: "state" });
  else {
    rows.push({ k: "chips" }, { k: "bar" });
    if (courses.isPending || courses.isError || list.length === 0) rows.push({ k: "state" });
    else list.forEach((c, index) => rows.push({ k: "course", id: c.id ?? String(index), index }));
  }

  function renderItem({ item }: { item: Row }) {
    switch (item.k) {
      case "tabs":
        return (
          <View className="h-12 flex-row items-center border-b border-line bg-surface px-4">
            {pinned ? (
              <View className="mr-3 size-9 overflow-hidden rounded-full border-2 border-brand">
                <RoundImage uri={found!.avatarUrl} size={32} ring="border-transparent" />
              </View>
            ) : null}
            {(["courses", "about"] as const).map((value) => {
              const on = tab === value;
              return (
                <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(value)} className="relative h-12 flex-row items-center gap-2 px-4">
                  <RNText className={`font-sans-bold text-[15px] ${on ? "text-fg" : "text-fg-muted"}`}>{t(`mShop:instructor.tabs.${value}`)}</RNText>
                  {value === "courses" && found!.publishedCourseCount > 0 ? <RNText className="font-sans-bold text-[13px] text-fg-subtle">{formatNumber(found!.publishedCourseCount)}</RNText> : null}
                  {on ? <View className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-[3px] bg-brand" /> : null}
                </Pressable>
              );
            })}
          </View>
        );
      case "about":
        return <About profile={found!} />;
      case "chips":
        return (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4 pt-5">
            <CategoryChip label={t("mShop:instructor.filters.all")} count={found!.publishedCourseCount} on={!categoryId} onPress={() => setCategoryId(undefined)} />
            {found!.categories.map((c) => (
              <CategoryChip key={c.id} label={c.name} count={c.courseCount} on={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
            ))}
          </ScrollView>
        );
      case "bar":
        return (
          <View className="flex-row items-center justify-end gap-2 px-4 pb-1 pt-4">
            <Pressable accessibilityRole="button" accessibilityLabel={t("catalog:sort.label")} onPress={() => setSortOpen(true)} className="h-11 flex-row items-center gap-2 rounded-xl bg-canvas px-3.5 active:bg-soft">
              <RNText className="font-sans-semibold text-sm text-fg-subtle">{t("catalog:sort.label")}</RNText>
              <RNText className="font-sans-bold text-sm text-fg">{t(`catalog:${SORT_LABEL[sort]}`)}</RNText>
              <ChevronDown size={16} color={colors.fgMuted} />
            </Pressable>
            <View accessibilityRole="radiogroup" className="flex-row gap-0.5 rounded-xl bg-canvas p-1">
              {(["grid", "list"] as const).map((id) => {
                const Icon = id === "grid" ? LayoutGrid : List;
                const on = view === id;
                return (
                  <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t(`catalog:view.${id}`)} onPress={() => setView(id)} className={`size-9 items-center justify-center rounded-[9px] ${on ? "bg-surface" : ""}`}>
                    <Icon size={18} color={on ? colors.brand : colors.fgSubtle} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      case "course": {
        const course = byId.get(item.id);
        if (!course) return null;
        return (
          <View className="px-4 pt-4">
            <CourseCard course={course} detail variant={view === "grid" ? "stacked" : "row"} owned={Boolean(course.id && enrolled.data?.has(course.id))} />
          </View>
        );
      }
      case "state":
        if (!hasCourses) {
          return (
            <View className="px-4 pt-6">
              <EmptyState
                lucide={BookOpen}
                title={t("mShop:instructor.empty.title")}
                body={t("mShop:instructor.empty.text", { name: found!.name })}
                action={<Button variant="secondary" className="mt-2" label={t("mShop:instructor.empty.explore")} onPress={() => router.push("/courses")} />}
              />
            </View>
          );
        }
        return (
          <View className="px-4 pt-4">
            {courses.isPending ? (
              <ListSkeleton rows={2} />
            ) : courses.isError ? (
              <EmptyState lucide={RefreshCw} title={t("mShop:instructor.coursesFailed")} action={<Button className="mt-2" label={t("common:state.retry")} onPress={() => void courses.refetch()} />} />
            ) : (
              <EmptyState
                lucide={BookOpen}
                title={t("mShop:instructor.emptyFilter.title")}
                action={<Button variant="secondary" className="mt-2" label={t("mShop:instructor.emptyFilter.clear")} onPress={() => setCategoryId(undefined)} />}
              />
            )}
          </View>
        );
    }
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setPinned(e.nativeEvent.contentOffset.y > cardH);
  }

  const link = `${env.webUrl}/instructors/${instructorId}`;
  const actions = (
    <View className="flex-row items-center">
      <IconButton icon={Link2} label={t("mEngage:copy.link")} onPress={() => void copyText(link, t("catalog:cardMenu.copied"))} />
      <IconButton icon={Share2} label={t("catalog:cardMenu.share")} onPress={() => void shareText(`${found.name ?? ""}\n${link}`.trim())} />
      {cart}
    </View>
  );

  return (
    <Screen title={title} right={actions} scroll={false}>
      <FlatList
        data={rows}
        keyExtractor={(r) => (r.k === "course" ? r.id : r.k)}
        renderItem={renderItem}
        ListHeaderComponent={<ProfileCard profile={found} onLayout={(e) => setCardH(e.nativeEvent.layout.height)} />}
        stickyHeaderIndices={[1]}
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerClassName="pb-16"
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (courses.hasNextPage && !courses.isFetchingNextPage) void courses.fetchNextPage();
        }}
        ListFooterComponent={courses.isFetchingNextPage ? <ActivityIndicator className="py-4" color={colors.brand} /> : undefined}
      />
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} value={sort} relevance={false} onPick={setSort} />
    </Screen>
  );
}

/** The backend's JSON sort; the price shorthands sort on `discountedPrice`. */
function sortJson(sort: CatalogSort) {
  const [field, direction] = (sort === "relevance" ? "rating,desc" : sort).split(",");
  return JSON.stringify({ [field === "price" ? "discountedPrice" : field]: direction.toUpperCase() });
}

/** A category filter pill with its course count. */
function CategoryChip({ label, count, on, onPress }: { label: string; count: number; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className={`h-10 flex-row items-center gap-1.5 rounded-full px-4 ${on ? "bg-brand" : "border border-line bg-surface"}`}
    >
      <RNText className={`font-sans-bold text-sm ${on ? "text-on-brand" : "text-fg"}`}>{label}</RNText>
      <RNText className={`font-sans-bold text-sm ${on ? "text-on-brand opacity-80" : "text-fg-subtle"}`}>{count}</RNText>
    </Pressable>
  );
}

/** The wide profile card: a ringed portrait with the partner credential, the name, the first sentence of the bio, icon-led figures. */
function ProfileCard({ profile, onLayout }: { profile: InstructorPublicResponse; onLayout: (e: LayoutChangeEvent) => void }) {
  const { t } = useTranslation("mShop");
  const joined = monthYear(profile.joinedAt);
  const lead = headline(profile.bio);
  const cats = [...profile.categories].sort((a, b) => b.courseCount - a.courseCount);
  const rows = [
    { id: "courses", icon: <BookOpen size={20} color={colors.fgSubtle} />, text: profile.publishedCourseCount ? t("instructor.v2.meta.courses", { count: profile.publishedCourseCount, cats: profile.categories.length }) : t("instructor.v2.meta.noCourses") },
    profile.enrollmentCount ? { id: "enrollments", icon: <Users size={20} color={colors.fgSubtle} />, text: t("instructor.v2.meta.enrollments", { n: formatNumber(profile.enrollmentCount) }) } : null,
    {
      id: "rating",
      icon: <Star size={20} color={profile.ratingAverage != null ? colors.star : colors.fgSubtle} fill={profile.ratingAverage != null ? colors.star : "none"} />,
      text: profile.ratingAverage != null ? `${profile.ratingAverage.toFixed(1)} ${t("instructor.v2.meta.rating", { n: formatNumber(profile.ratingCount) })}` : t("instructor.v2.meta.noRating"),
      bold: profile.ratingAverage != null ? profile.ratingAverage.toFixed(1) : undefined,
    },
    joined ? { id: "joined", icon: <CalendarDays size={20} color={colors.fgSubtle} />, text: t("instructor.joined", { date: joined }) } : null,
  ].filter((r) => r !== null);
  return (
    <View onLayout={onLayout} className="px-4 pb-6 pt-4">
      <View className="overflow-hidden rounded-xl p-5" style={{ backgroundColor: "#f9fcf5" }}>
        <Gradient stops={[[0, colors.pop, 0], [0.6, colors.brand, 0.05], [1, colors.pop, 0.4]]} from={[0, 0]} to={[1, 1]} />
        <Gradient stops={[[0, colors.ok, 0], [1, colors.ok, 0.18]]} from={[0.5, 0.2]} to={[1, 1]} />
        <View className="gap-5">
          <View className="self-start">
            <View className="size-[112px] overflow-hidden rounded-full border-4 border-brand bg-surface p-1.5">
              <RoundImage uri={profile.avatarUrl} size={88} ring="border-transparent" />
              {!profile.avatarUrl ? <View className="absolute inset-0 items-center justify-center"><RNText className="font-sans-extrabold text-4xl text-brand">{initials(profile.name)}</RNText></View> : null}
            </View>
            <View className="absolute bottom-1 right-1 size-9 items-center justify-center rounded-full border-4 border-surface bg-ink">
              <BadgeCheck size={20} color={colors.white} />
            </View>
          </View>
          <View className="flex-row items-center gap-3">
            <View className="size-10 items-center justify-center rounded-full bg-brand-subtle">
              <GraduationCap size={20} color={colors.brand} />
            </View>
            <View className="min-w-0 flex-1">
              <RNText className="font-sans-semibold text-sm text-fg">{t("instructor.v2.partner")}</RNText>
              <RNText className="font-sans text-sm text-fg-muted">{joined ? t("instructor.v2.verifiedSince", { date: joined }) : t("instructor.verifiedShort")}</RNText>
            </View>
          </View>
          <View className="gap-4">
            <RNText className="font-sans text-sm text-fg-muted">{t("instructor.v2.eyebrow")}</RNText>
            <RNText className="-mt-2 font-sans-semibold text-4xl leading-[44px] tracking-[-0.8px] text-fg">{profile.name}</RNText>
            {lead ? <RNText className="font-sans text-lg leading-[27px] text-fg-muted">{lead}</RNText> : null}
            <View className="mt-1 gap-2.5">
              {rows.map((row) => (
                <View key={row.id} className="flex-row items-center gap-3">
                  {row.icon}
                  <RNText className="min-w-0 flex-1 font-sans text-base text-fg">{row.text}</RNText>
                </View>
              ))}
            </View>
            {cats.length ? (
              <View className="mt-1 flex-row flex-wrap gap-2">
                {cats.map((c) => (
                  <View key={c.id} className="rounded-full border border-line bg-surface px-2.5 py-0.5">
                    <RNText className="font-sans-bold text-xs text-fg-muted">{c.name}</RNText>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0]?.[0] ?? "")).toUpperCase();
}

/** The Giới thiệu tab: the bio's first paragraph as a lead, then how the figures are counted. */
function About({ profile }: { profile: InstructorPublicResponse }) {
  const { t } = useTranslation("mShop");
  const [lead, ...rest] = (profile.bio ?? "").split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <View className="gap-5 px-4 pt-8">
      {lead ? (
        <>
          <RNText className="font-sans-semibold text-xl leading-[30px] text-fg">{lead}</RNText>
          {rest.map((paragraph) => (
            <RNText key={paragraph.slice(0, 40)} className="font-sans text-lg leading-[28px] text-fg">
              {paragraph}
            </RNText>
          ))}
        </>
      ) : (
        <RNText className="font-sans text-base text-fg-muted">{t("instructor.about.empty", { name: profile.name })}</RNText>
      )}
      <View className="mt-3 flex-row gap-3 rounded-lg bg-soft p-4">
        <Info size={20} color={colors.fgSubtle} />
        <View className="min-w-0 flex-1">
          <RNText className="font-sans-semibold text-sm text-fg">{t("instructor.about.numbersHeading")}</RNText>
          <RNText className="mt-1 font-sans text-sm leading-[20px] text-fg-muted">{t("instructor.about.numbers", { name: profile.name })}</RNText>
        </View>
      </View>
    </View>
  );
}
