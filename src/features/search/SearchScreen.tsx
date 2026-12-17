import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { History, Search, SearchX, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text as RNText, TextInput, View } from "react-native";
import { formatVnd } from "@/features/cart/format";
import { categoriesQuery, initialFilters, loadCatalogPage, populatedTopics, pricesOf } from "@/features/catalog/catalog-model";
import { CourseImage } from "@/features/catalog/CourseImage";
import { useEnrolledIds } from "@/features/catalog/enrolled";
import { categoryIcon } from "@/features/catalog/ExploreSections";
import type { CourseResponse } from "@/shared/types";
import { Badge, Button, colors, EmptyState, ErrorState, ListGroup, ListItem, Skeleton, Chip } from "@/shared/ui";
import { SafeAreaView } from "@/shared/ui/styled";
import { useRecentSearches } from "./recent";

const INSTANT_RESULTS = 6;
const DEBOUNCE_MS = 300;
// 14dp row padding + the 56dp picture + the 10.5dp gap: where a result's text starts
const RESULT_INSET = 80.5;

/**
 * The search screen the top bar's magnifier opens: a focused field with Huỷ; before typing, the learner's recent
 * searches and the topics; while typing, instant results (the catalogue's own call) and a row for the full list.
 */
export function SearchScreen() {
  const { t } = useTranslation(["mShop", "catalog", "common"]);
  const router = useRouter();
  const [text, setText] = useState("");
  const [settled, setQuery] = useState("");
  const typed = text.trim();
  // the debounced text; nothing once the field is empty
  const query = typed ? settled : "";
  const recent = useRecentSearches();
  const categories = useQuery(categoriesQuery);
  const topics = populatedTopics(categories.data ?? [], 8);
  const enrolled = useEnrolledIds();

  useEffect(() => {
    if (!typed) return;
    const timer = setTimeout(() => setQuery(typed), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const found = useQuery({
    queryKey: ["search", "instant", query],
    queryFn: ({ signal }) => loadCatalogPage(initialFilters({ query }), 1, signal),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  });
  const hits = found.data?.data?.slice(0, INSTANT_RESULTS) ?? [];

  const cancel = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const openAll = (q: string) => {
    recent.add(q);
    router.push({ pathname: "/courses", params: { query: q } });
  };
  const openCourse = (course: CourseResponse) => {
    if (!course.id) return;
    recent.add(typed);
    router.push({ pathname: "/courses/[id]", params: { id: course.id } });
  };
  const pickRecent = (q: string) => {
    setText(q);
    setQuery(q);
  };

  let body;
  if (!typed) {
    body = (
      <>
        {recent.items.length > 0 ? (
          <View>
            <View className="mb-1.5 flex-row items-center justify-between px-4">
              <RNText className="font-sans-semibold text-xs uppercase tracking-wider text-fg-subtle">{t("mShop:search.recent")}</RNText>
              <Pressable accessibilityRole="button" hitSlop={10} onPress={recent.clear}>
                <RNText className="font-sans-bold text-sm text-brand">{t("mShop:search.clearRecent")}</RNText>
              </Pressable>
            </View>
            <ListGroup>
              {recent.items.map((q) => (
                <ListItem
                  key={q}
                  icon={History}
                  label={q}
                  chevron={false}
                  onPress={() => pickRecent(q)}
                  trailing={
                    <Pressable accessibilityRole="button" accessibilityLabel={t("mShop:search.removeRecent", { q })} hitSlop={8} onPress={() => recent.remove(q)} className="size-8 items-center justify-center rounded-lg active:bg-soft">
                      <X size={16} color={colors.fgSubtle} />
                    </Pressable>
                  }
                />
              ))}
            </ListGroup>
          </View>
        ) : null}
        {topics.length > 0 ? (
          <View>
            <RNText className="mb-2 px-4 font-sans-semibold text-xs uppercase tracking-wider text-fg-subtle">{t("mShop:search.topics")}</RNText>
            <View className="flex-row flex-wrap gap-2">
              {topics.map((c) => (
                <Chip variant="filter" key={c.id} label={c.name ?? ""} icon={categoryIcon(c.name)} onPress={() => c.id && router.push({ pathname: "/courses", params: { categoryId: c.id } })} />
              ))}
            </View>
          </View>
        ) : null}
      </>
    );
  } else if (found.isError) {
    body = <ErrorState onRetry={() => void found.refetch()} />;
  } else if (!query || found.isPending) {
    body = <ResultSkeleton />;
  } else if (hits.length === 0) {
    body = (
      <EmptyState
        lucide={SearchX}
        title={t("catalog:nores.titleQueryOnly", { q: query })}
        body={t("mShop:search.emptyText")}
        action={<Button variant="secondary" label={t("catalog:search.clear")} onPress={() => setText("")} className="mt-2" />}
      />
    );
  } else {
    body = (
      <View className="gap-4" style={{ opacity: typed !== query ? 0.6 : 1 }}>
        <ListGroup inset={RESULT_INSET}>
          {hits.map((course) => (
            <ResultRow key={course.id} course={course} owned={Boolean(course.id && enrolled.data?.has(course.id))} onPress={() => openCourse(course)} />
          ))}
        </ListGroup>
        <ListGroup>
          <ListItem icon={Search} label={t("mShop:search.seeAll", { q: query })} onPress={() => openAll(query)} />
        </ListGroup>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top"]}>
      <View className="flex-row items-center gap-2 px-4 py-2.5">
        <View className="h-11 min-w-0 flex-1 flex-row items-center gap-2.5 rounded-xl bg-surface px-3.5">
          <Search size={18} color={colors.fgSubtle} />
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            returnKeyType="search"
            autoCorrect={false}
            onSubmitEditing={() => typed && openAll(typed)}
            placeholder={t("common:nav.searchPlaceholder")}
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
        <Pressable accessibilityRole="button" hitSlop={8} onPress={cancel} className="h-11 justify-center px-1">
          <RNText className="font-sans-semibold text-base text-brand">{t("mShop:search.cancel")}</RNText>
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerClassName="gap-6 px-4 pb-10 pt-3">
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

/** An instant result: the cover, the title, the instructor, then the price or "Đã sở hữu". */
function ResultRow({ course, owned, onPress }: { course: CourseResponse; owned: boolean; onPress: () => void }) {
  const { t } = useTranslation(["mShop", "common"]);
  const { effective } = pricesOf(course);
  const title = course.title ?? t("common:card.untitled");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} className="flex-row items-center gap-3 px-4 py-2.5 active:bg-soft">
      <CourseImage uri={course.images?.[0]?.imageUrl} className="h-[42px] w-14 shrink-0" rounded="rounded-lg" />
      <View className="min-w-0 flex-1 gap-0.5">
        <RNText numberOfLines={2} className="font-sans-bold text-[15px] leading-5 text-fg">
          {title}
        </RNText>
        {course.instructor?.name ? (
          <RNText numberOfLines={1} className="font-sans text-sm text-fg-muted">
            {course.instructor.name}
          </RNText>
        ) : null}
        {owned ? (
          <View className="pt-0.5">
            <Badge tone="ok" label={t("mShop:catalog.owned")} />
          </View>
        ) : (
          <RNText className="font-sans-extrabold text-sm text-fg">{effective > 0 ? formatVnd(effective) : t("mShop:search.free")}</RNText>
        )}
      </View>
    </Pressable>
  );
}

function ResultSkeleton() {
  return (
    <View className="overflow-hidden rounded-xl bg-surface">
      {[0, 1, 2, 3].map((i) => (
        <View key={i} className="flex-row items-center gap-3 px-4 py-2.5">
          <Skeleton className="h-[42px] w-14 rounded-lg" />
          <View className="flex-1 gap-2">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-1/3" />
          </View>
        </View>
      ))}
    </View>
  );
}
