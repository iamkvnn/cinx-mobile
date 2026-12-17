import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter, useSegments } from "expo-router";
import { ChevronDown, ChevronLeft, Search, SearchX, ShoppingCart, SlidersHorizontal, WifiOff, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, Text as RNText, TextInput, View } from "react-native";
import { useCartCount } from "@/features/cart/cart-data";
import { formatNumber, formatVnd } from "@/features/cart/format";
import { TopBar } from "@/features/shell/TopBar";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import type { CategoryResponse, CourseResponse } from "@/shared/types";
import { Button, colors, IconButton, ListSkeleton, Screen, useTabBarInset, useTopEdge } from "@/shared/ui";
import {
  DURATION_PRESETS,
  PRICE_PRESETS,
  SORT_LABEL,
  categoriesQuery,
  populatedTopics,
  defaultSort,
  hasAnyFilter,
  initialFilters,
  loadCatalogPage,
  withoutFilters,
  type CatalogFilters,
} from "./catalog-model";
import { CourseCard } from "./CourseCard";
import { useEnrolledIds } from "./enrolled";
import { CategoryTiles, CategoryTilesSkeleton, CourseRail, SectionHead } from "./ExploreSections";
import { FeaturedHero, FeaturedHeroSkeleton } from "./FeaturedHero";
import { FilterSheet } from "./FilterSheet";
import { SortSheet } from "./SortSheet";

type FilterKey = "categoryId" | "instructorId" | "rating" | "price" | "duration" | "cert" | "sale";

type Item =
  | { k: "topics" }
  | { k: "featured" }
  | { k: "newest" }
  | { k: "paths" }
  | { k: "topicRail"; category: CategoryResponse }
  | { k: "allTitle" }
  | { k: "bar" }
  | { k: "chips" }
  | { k: "course"; course: CourseResponse }
  | { k: "skeleton" }
  | { k: "error" }
  | { k: "empty" };

function activeKeys(f: CatalogFilters): FilterKey[] {
  const keys: FilterKey[] = [];
  if (f.categoryId) keys.push("categoryId");
  if (f.instructorId) keys.push("instructorId");
  if (f.rating) keys.push("rating");
  if (f.priceFrom !== undefined || f.priceTo !== undefined) keys.push("price");
  if (f.duration) keys.push("duration");
  if (f.cert) keys.push("cert");
  if (f.sale) keys.push("sale");
  return keys;
}

function dropFilter(f: CatalogFilters, key: FilterKey): Partial<CatalogFilters> {
  if (key === "price") return { priceFrom: undefined, priceTo: undefined };
  if (key === "cert" || key === "sale") return { [key]: false };
  return { [key]: undefined };
}

/**
 * The catalog, on the Khám phá tab and as /courses. Browsing (no query, no filter): a large title, a bar that opens the
 * search screen, topic tiles, course rails, the career paths, then a sticky filter and sort bar over one endless list of
 * course cards. A query or a filter (a topic tile, "Xem tất cả", /courses?query=) turns it into the results list.
 */
export function CatalogScreen() {
  const { t } = useTranslation(["catalog", "common", "mShop"]);
  const router = useRouter();
  const onTab = (useSegments() as string[]).includes("(tabs)");
  const seed = useLocalSearchParams<{ query?: string; categoryId?: string; instructorId?: string }>();
  const [filters, setFilters] = useState<CatalogFilters>(() => initialFilters(seed));
  // a link that arrives with a query or a topic starts on the results list; "Xem tất cả" and the topic tiles move there too
  const [listOnly, setListOnly] = useState(Boolean(seed.query || seed.categoryId || seed.instructorId));
  const [sheet, setSheet] = useState(false);
  const tabInset = useTabBarInset();
  const topEdge = useTopEdge();
  const [sortOpen, setSortOpen] = useState(false);
  const list = useRef<FlatList<Item>>(null);
  const cartCount = useCartCount().data ?? 0;

  const categories = useQuery(categoriesQuery);
  const paths = useQuery({
    queryKey: ["catalog", "featured-paths"],
    queryFn: async () => (await FeaturedApi.getFeaturedPaths()).data ?? [],
    retry: false,
    staleTime: 5 * 60_000,
  });
  const stats = useQuery({
    queryKey: ["home", "public-stats"],
    queryFn: async () => (await FeaturedApi.getPublicStats()).data,
    retry: false,
    staleTime: 10 * 60_000,
  });
  const enrolled = useEnrolledIds();
  const catalog = useInfiniteQuery({
    queryKey: ["courses", "catalog", filters],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => loadCatalogPage(filters, pageParam, signal),
    getNextPageParam: (last, _all, page) => (!last.hybrid && page < (last.meta?.totalPages ?? 1) ? page + 1 : undefined),
  });

  const courses = useMemo(() => catalog.data?.pages.flatMap((p) => p.data ?? []) ?? [], [catalog.data]);
  const total = catalog.data?.pages[0]?.meta?.totalElements;
  const keys = activeKeys(filters);
  const categoryList = useMemo(() => categories.data ?? [], [categories.data]);
  const categoryName = categoryList.find((c) => c.id === filters.categoryId)?.name;
  const courseTotal = stats.data?.courseCount;
  // the two biggest topics get a rail of their own
  const topics = useMemo(() => populatedTopics(categoryList, 12), [categoryList]);
  const bigTopics = topics.slice(0, 2);
  // browse = no query, no filter and no wish for the plain list; anything else is the results list
  const searchMode = Boolean(filters.query) || keys.length > 0 || listOnly;

  const change = (patch: Partial<CatalogFilters>) => setFilters((f) => ({ ...f, ...patch }));
  // a new query brings the sort that suits it (relevance) unless the reader picked another
  const commitQuery = useCallback(
    (query?: string) => setFilters((f) => ({ ...f, query, sort: f.sort === defaultSort(f.query) ? defaultSort(query) : f.sort })),
    [],
  );
  const toTop = () => list.current?.scrollToOffset({ offset: 0, animated: false });
  // a rail's "Xem tất cả", or a topic tile: the results list with that sort or topic
  const openList = (patch: Partial<CatalogFilters>) => {
    change(patch);
    setListOnly(true);
    toTop();
  };
  const backToBrowse = () => {
    setListOnly(false);
    setFilters(initialFilters({}));
    toTop();
  };

  const chipLabel = (key: FilterKey) => {
    if (key === "categoryId") return categoryName ?? t("catalog:filters.topic");
    if (key === "instructorId") return t("catalog:filters.instructor");
    if (key === "rating") return t("catalog:filters.chipRating", { n: filters.rating });
    if (key === "cert") return t("catalog:filters.certificate");
    if (key === "sale") return t("catalog:filters.onSale");
    if (key === "duration") return t(DURATION_PRESETS.find((d) => d.id === filters.duration)?.labelKey ?? "catalog:filters.duration");
    const preset = PRICE_PRESETS.find((p) => p.from === filters.priceFrom && p.to === filters.priceTo);
    if (preset) return t(preset.labelKey);
    if (filters.priceFrom !== undefined && filters.priceTo !== undefined) return `${formatVnd(filters.priceFrom)} – ${formatVnd(filters.priceTo)}`;
    if (filters.priceFrom !== undefined) return `≥ ${formatVnd(filters.priceFrom)}`;
    return `≤ ${formatVnd(filters.priceTo ?? 0)}`;
  };

  const items: Item[] = [];
  if (!searchMode) {
    items.push({ k: "topics" }, { k: "featured" }, { k: "newest" });
    if (paths.isPending || (paths.data && paths.data.length > 0)) items.push({ k: "paths" });
    for (const category of bigTopics) items.push({ k: "topicRail", category });
    items.push({ k: "allTitle" });
  }
  items.push({ k: "bar" });
  if (keys.length > 0) items.push({ k: "chips" });
  if (catalog.isPending) items.push({ k: "skeleton" });
  else if (catalog.isError && courses.length === 0) items.push({ k: "error" });
  else if (courses.length === 0) items.push({ k: "empty" });
  else for (const course of courses) items.push({ k: "course", course });
  // the list header is child 0 of the scroll view, so the bar's index is one past its place in `items`
  const barIndex = items.findIndex((i) => i.k === "bar") + 1;

  const resultsTitle = filters.query ? t("catalog:search.resultsTitle", { q: filters.query }) : (categoryName ?? t("catalog:hero.fallbackTitle"));
  const searchPlaceholder = courseTotal !== undefined ? t("catalog:search.placeholder", { total: formatNumber(courseTotal) }) : t("common:nav.searchPlaceholder");

  const searchBar = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("common:nav.searchTitle")}
      onPress={() => router.push("/search")}
      className="mx-4 h-12 flex-row items-center gap-2.5 rounded-xl bg-surface px-3.5 active:bg-soft"
    >
      <Search size={18} color={colors.fgSubtle} />
      <RNText numberOfLines={1} className="min-w-0 flex-1 font-sans-semibold text-sm text-fg-subtle">
        {searchPlaceholder}
      </RNText>
    </Pressable>
  );

  // browsing: the large title (on the tab) and the search bar; results on the tab: a way back and the title; results on /courses: the screen's own bar says it
  const header = !searchMode ? (
    <View className="pb-1">
      {onTab ? (
        <RNText accessibilityRole="header" className="px-4 pb-3 pt-2 font-sans-extrabold text-3xl tracking-tight text-fg">
          {t("common:nav.explore")}
        </RNText>
      ) : null}
      {searchBar}
    </View>
  ) : onTab ? (
    <View className="flex-row items-center gap-1 px-2 pb-2 pt-1">
      <Pressable accessibilityRole="button" accessibilityLabel={t("mShop:explore.backToExplore")} hitSlop={8} onPress={backToBrowse} className="size-10 items-center justify-center rounded-md active:bg-soft">
        <ChevronLeft size={22} color={colors.fgMuted} />
      </Pressable>
      <RNText numberOfLines={1} className="min-w-0 flex-1 font-sans-extrabold text-xl tracking-tight text-fg">
        {resultsTitle}
      </RNText>
    </View>
  ) : undefined;

  const openPath = (id: string) => router.push({ pathname: "/paths/[id]", params: { id } });

  function renderItem({ item }: { item: Item }) {
    switch (item.k) {
      case "topics":
        return (
          <View>
            <SectionHead title={t("mShop:explore.topics")} />
            {categories.isPending ? <CategoryTilesSkeleton /> : <CategoryTiles categories={topics}onPick={(categoryId) => openList({ categoryId })} />}
          </View>
        );
      case "featured":
        return <CourseRail title={t("mShop:explore.featured")} filters={initialFilters({})} owned={enrolled.data} onSeeAll={() => openList({ sort: "rating,desc" })} />;
      case "newest":
        return <CourseRail title={t("mShop:explore.newest")} filters={{ ...initialFilters({}), sort: "createdAt,desc" }} owned={enrolled.data} onSeeAll={() => openList({ sort: "createdAt,desc" })} />;
      case "paths":
        return (
          <View>
            <SectionHead title={t("mShop:explore.paths")} />
            {paths.data ? <FeaturedHero paths={paths.data} onOpenPath={openPath} /> : <FeaturedHeroSkeleton />}
          </View>
        );
      case "topicRail":
        return (
          <CourseRail
            title={item.category.name ?? ""}
            filters={{ ...initialFilters({}), categoryId: item.category.id }}
            owned={enrolled.data}
            onSeeAll={() => openList({ categoryId: item.category.id })}
          />
        );
      case "allTitle":
        return <SectionHead title={t("mShop:explore.all")} />;
      case "bar":
        return (
          <View className="gap-2.5 border-b border-line bg-canvas px-4 py-3">
            {searchMode ? <SearchBox value={filters.query} onCommit={commitQuery} placeholder={searchPlaceholder} /> : null}
            <View className="flex-row items-center gap-2.5">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("catalog:filters.open")}
                onPress={() => setSheet(true)}
                className="h-11 flex-row items-center gap-2 rounded-xl border-[1.5px] border-line-strong bg-surface px-3.5 active:bg-soft"
              >
                <SlidersHorizontal size={16} color={colors.fg} />
                <RNText className="font-sans-bold text-sm text-fg">{t("catalog:filters.open")}</RNText>
                {keys.length > 0 ? (
                  <View className="h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5">
                    <RNText className="font-sans-extrabold text-xs text-on-brand">{keys.length}</RNText>
                  </View>
                ) : null}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("catalog:sort.label")}
                onPress={() => setSortOpen(true)}
                className="h-11 flex-1 flex-row items-center justify-end gap-2 rounded-xl bg-surface px-3.5 active:bg-soft"
              >
                <RNText className="font-sans-semibold text-sm text-fg-subtle">{t("catalog:sort.label")}</RNText>
                <RNText numberOfLines={1} className="shrink font-sans-bold text-sm text-fg">
                  {t(`catalog:${SORT_LABEL[filters.sort]}`)}
                </RNText>
                <ChevronDown size={16} color={colors.fgMuted} />
              </Pressable>
            </View>
          </View>
        );
      case "chips":
        return (
          <View className="flex-row flex-wrap items-center gap-2 px-4 pt-3">
            {keys.map((key) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={t("catalog:nores.remove", { filter: chipLabel(key) })}
                onPress={() => change(dropFilter(filters, key))}
                className="min-h-[30px] max-w-full flex-row items-center gap-1.5 rounded-full bg-brand-subtle py-1 pl-3 pr-2"
              >
                <RNText numberOfLines={1} className="shrink font-sans-bold text-[13px] text-brand">
                  {chipLabel(key)}
                </RNText>
                <X size={14} color={colors.brand} />
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setFilters(withoutFilters(filters))}>
              <RNText className="font-sans-bold text-[13px] text-fg-muted underline">{t("catalog:filters.clearAll")}</RNText>
            </Pressable>
          </View>
        );
      case "course":
        return (
          <View className="px-4 pt-3">
            <CourseCard course={item.course} owned={Boolean(item.course.id && enrolled.data?.has(item.course.id))} />
          </View>
        );
      case "skeleton":
        return (
          <View className="px-4 pt-4">
            <ListSkeleton rows={4} />
          </View>
        );
      case "error":
        return (
          <StateBlock
            tone="error"
            title={t("catalog:error.title")}
            text={t("catalog:error.text")}
            action={<Button variant="tactile" label={t("common:state.retry")} loading={catalog.isFetching} onPress={() => void catalog.refetch()} />}
          />
        );
      case "empty":
        return (
          <StateBlock
            title={
              filters.query && keys.length > 0
                ? t("catalog:nores.title", { q: filters.query, n: keys.length })
                : filters.query
                  ? t("catalog:nores.titleQueryOnly", { q: filters.query })
                  : t("catalog:nores.titleNoQuery", { n: keys.length })
            }
            action={
              hasAnyFilter(filters) ? (
                <Button variant="secondary" label={t("catalog:nores.clearAll")} onPress={() => setFilters(withoutFilters(filters))} />
              ) : filters.query ? (
                <Button variant="secondary" label={t("catalog:search.clear")} onPress={() => commitQuery(undefined)} />
              ) : undefined
            }
          />
        );
    }
  }

  const results = (
    <FlatList
      ref={list}
      data={items}
      keyExtractor={(item, i) => (item.k === "course" ? (item.course.id ?? String(i)) : item.k === "topicRail" ? `topic-${item.category.id}` : item.k)}
      renderItem={renderItem}
      ListHeaderComponent={header}
      stickyHeaderIndices={[barIndex]}
      onScroll={topEdge.onScroll}
      scrollEventThrottle={topEdge.scrollEventThrottle}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 40 + tabInset }}
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (catalog.hasNextPage && !catalog.isFetchingNextPage) void catalog.fetchNextPage();
      }}
      refreshing={catalog.isRefetching && !catalog.isFetchingNextPage}
      onRefresh={() => void catalog.refetch()}
      ListFooterComponent={catalog.isFetchingNextPage ? <ActivityIndicator className="py-4" color={colors.brand} /> : undefined}
    />
  );

  const sheets = (
    <>
      <FilterSheet
        open={sheet}
        onClose={() => setSheet(false)}
        filters={filters}
        categories={categoryList}
        totalCount={courseTotal}
        total={total}
        onChange={change}
        onClearAll={() => setFilters(withoutFilters(filters))}
      />
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} value={filters.sort} relevance={Boolean(filters.query)} onPick={(sort) => change({ sort })} />
    </>
  );

  if (onTab) {
    return (
      <Screen top={<TopBar />} edge={topEdge.y} scroll={false}>
        {results}
        {sheets}
      </Screen>
    );
  }
  return (
    <Screen title={searchMode ? resultsTitle : t("catalog:hero.fallbackTitle")} right={<IconButton icon={ShoppingCart} label={t("common:nav.cart")} badge={cartCount} onPress={() => router.push("/cart")} />} scroll={false}>
      {results}
      {sheets}
    </Screen>
  );
}

/** A centred state block: an icon in a soft square, a heading, an optional action (StateCard / NoResults). */
function StateBlock({ title, text, action, tone }: { title: string; text?: string; action?: React.ReactNode; tone?: "error" }) {
  const Icon = tone === "error" ? WifiOff : SearchX;
  return (
    <View className="items-center gap-2.5 px-6 py-10">
      <View className={`mb-1 size-16 items-center justify-center rounded-[20px] ${tone === "error" ? "bg-bad-subtle" : "bg-brand-subtle"}`}>
        <Icon size={28} color={tone === "error" ? colors.bad : colors.brand} />
      </View>
      <RNText className="text-center font-sans-extrabold text-xl leading-[26px] text-fg">{title}</RNText>
      {text ? <RNText className="text-center font-sans text-sm leading-[21px] text-fg-muted">{text}</RNText> : null}
      {action ? <View className="mt-2">{action}</View> : null}
    </View>
  );
}

/** The search field. Typing is debounced, so the list is asked once the reader pauses. */
function SearchBox({ value, onCommit, placeholder }: { value?: string; onCommit: (query?: string) => void; placeholder: string }) {
  const { t } = useTranslation(["catalog", "common"]);
  const [text, setText] = useState(value ?? "");

  useEffect(() => {
    const next = text.trim() || undefined;
    if (next === value) return;
    const timer = setTimeout(() => onCommit(next), 450);
    return () => clearTimeout(timer);
  }, [text, value, onCommit]);

  return (
    <View className="h-11 flex-row items-center gap-2.5 rounded-xl bg-surface px-3.5">
      <Search size={18} color={colors.fgSubtle} />
      <TextInput
        value={text}
        onChangeText={setText}
        returnKeyType="search"
        autoCorrect={false}
        placeholder={placeholder}
        placeholderTextColor={colors.fgSubtle}
        accessibilityLabel={t("common:nav.searchTitle")}
        className="min-w-0 flex-1 p-0 font-sans-semibold text-sm text-fg"
      />
      {text ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t("catalog:search.clear")} hitSlop={10} onPress={() => setText("")} className="size-7 items-center justify-center rounded-lg">
          <X size={16} color={colors.fgSubtle} />
        </Pressable>
      ) : null}
    </View>
  );
}
