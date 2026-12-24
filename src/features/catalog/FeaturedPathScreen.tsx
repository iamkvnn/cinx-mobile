import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CircleCheck, Route, ShoppingCart } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCartActions } from "@/features/cart/cart-data";
import { formatVnd } from "@/features/cart/format";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { toApiError } from "@/shared/api/errors";
import { Button, colors, EmptyState, ErrorState, ListSkeleton, Screen, Text } from "@/shared/ui";
import { pricesOf } from "./catalog-model";
import { CourseCard } from "./CourseCard";
import { useEnrolledIds } from "./enrolled";

/** One featured career path (cinx-web PathPage on a phone): what it teaches, its courses in order and one button to buy them. */
export function FeaturedPathScreen() {
  const { t } = useTranslation(["path", "catalog", "common", "cart"]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const path = useQuery({
    queryKey: ["catalog", "featured-path", id],
    queryFn: async () => (await FeaturedApi.getFeaturedPath(id)).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
  });
  const enrolled = useEnrolledIds();
  const actions = useCartActions();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const data = path.data;
  if (!data) {
    const missing = path.isSuccess || toApiError(path.error)?.status === 404;
    return (
      <Screen title={t("path:breadcrumb")} scroll={false}>
        {path.isPending ? (
          <View className="p-4">
            <ListSkeleton rows={4} />
          </View>
        ) : missing ? (
          <EmptyState lucide={Route} title={t("path:notfound.title")} body={t("path:notfound.text")} />
        ) : (
          <ErrorState message={t("path:error.text")} onRetry={() => void path.refetch()} />
        )}
      </Screen>
    );
  }

  const courses = data.courses;
  const toBuy = courses.filter((c) => c.id && !enrolled.data?.has(c.id));
  const owned = courses.length - toBuy.length;
  const total = toBuy.reduce((sum, c) => sum + pricesOf(c).effective, 0);
  const rated = courses.filter((c) => typeof c.rating === "number");
  const average = rated.length ? rated.reduce((sum, c) => sum + (c.rating ?? 0), 0) / rated.length : null;
  const hours = courses.reduce((sum, c) => sum + (c.duration ? Math.max(1, Math.round(c.duration / 60)) : 0), 0);
  const tagOf = (index: number) =>
    index === 0 ? t("catalog:hero.start") : index === courses.length - 1 ? t("catalog:hero.goal") : t("catalog:hero.step", { n: index + 1 });
  const figures: [string, string][] = [
    [String(courses.length), t("path:figures.courses")],
    [t("path:figures.months", { n: data.estimatedMonths }), t("path:figures.perWeek", { n: data.hoursPerWeek })],
    ...(average === null ? [] : [[`${average.toFixed(1)}★`, t("path:figures.rating")] as [string, string]]),
  ];

  async function addAll() {
    setBusy(true);
    setNotice(null);
    let added = 0;
    // one at a time: the cart API takes a single course; the last add refreshes the cart for the batch
    for (const [i, course] of toBuy.entries()) {
      if ((await actions.add(course.id!, i < toBuy.length - 1)) === "added") added += 1;
    }
    setBusy(false);
    if (added === toBuy.length) router.push("/cart");
    else setNotice(added > 0 ? t("path:toast.partial", { a: added, y: toBuy.length }) : t("common:toast.addToCartFailed"));
  }

  return (
    <Screen title={t("path:breadcrumb")} scroll={false}>
      <ScrollView contentContainerClassName="gap-5 px-4 pb-6 pt-4">
        <View className="gap-2">
          <RNText className="font-sans-extrabold text-xs uppercase tracking-widest text-brand">{data.roleTitle}</RNText>
          <RNText className="font-sans-extrabold text-2xl leading-8 tracking-tight text-fg">{data.name}</RNText>
          {data.description ? <Text className="text-sm leading-5 text-fg-muted">{data.description}</Text> : null}
          {owned > 0 ? <Text className="font-sans-extrabold text-xs text-ok-strong">{t("path:ownedPill", { x: owned, n: courses.length })}</Text> : null}
        </View>
        <View className="flex-row gap-2">
          {figures.map(([value, label]) => (
            <View key={label} className="flex-1 rounded-lg border border-line bg-surface px-3 py-2.5">
              <RNText numberOfLines={1} className="font-sans-extrabold text-lg text-fg">{value}</RNText>
              <Text numberOfLines={2} className="font-sans-semibold text-xs text-fg-subtle">{label}</Text>
            </View>
          ))}
        </View>
        {data.outcomes.length > 0 ? (
          <View className="gap-2.5 rounded-xl bg-surface p-4">
            <RNText className="font-sans-extrabold text-base text-fg">{t("path:outcomes")}</RNText>
            {data.outcomes.map((outcome) => (
              <View key={outcome} className="flex-row gap-2.5">
                <CircleCheck size={18} color={colors.okStrong} />
                <Text className="min-w-0 flex-1 font-sans-semibold text-sm leading-5 text-fg-muted">{outcome}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <View className="gap-3">
          <RNText className="font-sans-extrabold text-lg text-fg">{t("path:cards")}</RNText>
          {courses.map((course, index) => (
            <View key={course.id} className="gap-1.5">
              <RNText className="font-sans-extrabold text-[11px] tracking-widest text-brand">{tagOf(index)}</RNText>
              <CourseCard course={course} owned={Boolean(course.id && enrolled.data?.has(course.id))} />
            </View>
          ))}
        </View>
      </ScrollView>
      <View className="gap-2 border-t border-line bg-surface px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        {notice ? <Text className="font-sans-semibold text-xs text-bad">{notice}</Text> : null}
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <RNText className="font-sans-extrabold text-lg text-fg">{toBuy.length ? formatVnd(total) : t("path:ownedCard")}</RNText>
            <Text numberOfLines={1} className="font-sans-semibold text-xs text-fg-subtle">{t("path:bar.subtitle", { n: courses.length, h: hours })}</Text>
          </View>
          {toBuy.length ? (
            <Button variant="tactile" icon={ShoppingCart} disabled={busy || enrolled.isPending} label={owned ? t("path:bar.addRest", { y: toBuy.length }) : t("path:bar.addAll")} onPress={() => void addAll()} />
          ) : (
            <Button variant="tactile" label={t("path:bar.continue")} onPress={() => router.push({ pathname: "/courses/[id]", params: { id: courses[0]?.id ?? "" } })} />
          )}
        </View>
      </View>
    </Screen>
  );
}
