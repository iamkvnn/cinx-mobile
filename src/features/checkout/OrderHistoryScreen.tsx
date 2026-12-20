import { useInfiniteQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ChevronRight, Receipt, WifiOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, Text, View } from "react-native";
import { selectUserId, useAuthStore } from "@/features/auth";
import { formatDateTime, formatVnd, orderNumber } from "@/features/cart/format";
import { OrderApi } from "@/shared/api/endpoints/commerce-api";
import { Button, colors, EmptyState, ListSkeleton, Notice, Screen } from "@/shared/ui";

export function OrderHistoryScreen() {
  const { t } = useTranslation(["profile", "common", "mShop"]);
  const router = useRouter();
  const userId = useAuthStore(selectUserId);
  const [pendingOnly, setPendingOnly] = useState(false);
  const history = useInfiniteQuery({
    queryKey: ["order-history", userId],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => OrderApi.getOrders({ page: pageParam, size: 20 }),
    getNextPageParam: (last, _pages, page) => page + 1 < (last.meta?.totalPages ?? 0) ? page + 1 : undefined,
    staleTime: 0,
  });
  const title = t("orders.title");
  if (history.isPending) return <Screen title={title}><ListSkeleton /></Screen>;
  if (!history.data) {
    return (
      <Screen title={title}>
        <EmptyState lucide={WifiOff} title={t("orders.error")}
          action={<Button label={t("common:state.retry")} onPress={() => void history.refetch()} />} />
      </Screen>
    );
  }

  // Page boundaries can shift when a new order is placed on another device.
  const orders = [...new Map(history.data.pages.flatMap((page) => page.data ?? []).map((order) => [order.id, order])).values()];
  const shown = pendingOnly ? orders.filter((order) => order.status === "PENDING") : orders;
  return (
    <Screen title={title} scroll={false}>
      <FlatList
        data={shown}
        keyExtractor={(order) => order.id}
        contentContainerClassName="gap-3 px-4 pb-10 pt-2"
        refreshing={history.isRefetching && !history.isFetchingNextPage}
        onRefresh={() => void history.refetch()}
        ListHeaderComponent={orders.length ? (
          <View className="gap-3">
            <View className="flex-row gap-2">
              <Button className="flex-1" variant={pendingOnly ? "secondary" : "tactile"} label={t("orders.filters.all")} onPress={() => setPendingOnly(false)} />
              <Button className="flex-1" variant={pendingOnly ? "tactile" : "secondary"} label={t("orders.filters.PENDING")} onPress={() => setPendingOnly(true)} />
            </View>
            {pendingOnly && history.hasNextPage ? <Text className="font-sans-medium text-sm text-fg-muted">{t("mShop:cart.loadedOnly")}</Text> : null}
          </View>
        ) : undefined}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/orders/[id]", params: { id: item.id } })}
            className="gap-2 rounded-2xl bg-surface p-4 active:opacity-70">
            <View className="flex-row items-center gap-2">
              <Text className="flex-1 font-sans-bold text-sm text-fg-muted">#{orderNumber(item.id)}</Text>
              <Text className="font-sans-bold text-sm text-brand">{t(`orders.filters.${item.status}`)}</Text>
              <ChevronRight size={16} color={colors.fgMuted} />
            </View>
            <Text numberOfLines={2} className="font-sans-extrabold text-base text-fg">{item.items.map((line) => line.title).join(" · ")}</Text>
            <Text className="font-sans-medium text-sm text-fg-muted">{t("orders.line", { n: item.items.length, date: formatDateTime(item.createdAt ?? item.paidAt) })}</Text>
            <Text className="font-sans-extrabold text-base text-fg">{formatVnd(item.totalAmount)}</Text>
          </Pressable>
        )}
        ListEmptyComponent={pendingOnly ? <EmptyState lucide={Receipt} title={t("orders.none")} /> : (
          <EmptyState lucide={Receipt} title={t("orders.empty")} body={t("orders.emptyText")}
            action={<Button label={t("orders.explore")} onPress={() => router.push("/courses")} />} />
        )}
        ListFooterComponent={
          <View className="gap-2">
            {history.isError ? <Notice tone="bad">{t("orders.error")}</Notice> : null}
            {history.hasNextPage ? <Button variant="secondary" label={t("orders.more")} loading={history.isFetchingNextPage}
              disabled={history.isFetching} onPress={() => void history.fetchNextPage()} /> : null}
          </View>
        }
      />
    </Screen>
  );
}
