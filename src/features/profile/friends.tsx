import { useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Search, Users } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Alert, TextInput, View } from "react-native";
import { RoundImage } from "@/features/catalog/CourseCard";
import { FriendsApi } from "@/shared/api/endpoints/friends-api";
import { toApiError } from "@/shared/api/errors";
import { localeOf } from "@/shared/i18n";
import { Avatar, Button, colors, EmptyState, ErrorState, ListSkeleton, Notice, Text } from "@/shared/ui";

const KEY = ["friends"] as const;
const PAGE = 50;

type Action = "accept" | "decline" | "cancel" | "unfriend";

/** Lower case without diacritics, so "binh" finds "Bình" and "duc" finds "Đức". */
const searchable = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().trim();

/** Bạn bè (cinx-web FriendsSection): requests to answer, the friends with a search, then the requests I sent. */
export function FriendsSection() {
  const { t, i18n } = useTranslation(["friends", "common"]);
  const router = useRouter();
  const client = useQueryClient();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const friends = useInfiniteQuery({
    queryKey: [...KEY, "list"],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => (await FriendsApi.list({ cursor: pageParam, limit: PAGE })).data ?? { items: [], nextCursor: null },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const incoming = useQuery({ queryKey: [...KEY, "requests", "incoming"], queryFn: async () => (await FriendsApi.requests("incoming")).data ?? [] });
  const outgoing = useQuery({ queryKey: [...KEY, "requests", "outgoing"], queryFn: async () => (await FriendsApi.requests("outgoing")).data ?? [] });
  const act = useMutation({
    mutationFn: ({ action, id }: { action: Action; id: string }) => FriendsApi[action](id),
    onMutate: () => setNotice(null),
    onError: (error, { action }) => setNotice(toApiError(error)?.code === "FRIEND_LIMIT" ? t("friends:error.limit") : t(`friends:error.${action}`)),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });

  const nameOf = (name: string) => name.trim() || t("friends:section.noName");
  const dayOf = (iso: string) => new Date(iso).toLocaleDateString(localeOf(i18n.language), { day: "2-digit", month: "2-digit", year: "numeric" });
  const all = friends.data?.pages.flatMap((p) => p.items) ?? [];
  const q = searchable(query);
  const shown = q ? all.filter((f) => searchable(nameOf(f.name)).includes(q)) : all;

  function unfriend(userId: string, name: string) {
    Alert.alert(t("friends:confirm.unfriendTitle", { name }), t("friends:confirm.unfriendText", { name }), [
      { text: t("friends:confirm.keep"), style: "cancel" },
      { text: t("friends:confirm.unfriendOk"), style: "destructive", onPress: () => act.mutate({ action: "unfriend", id: userId }) },
    ]);
  }

  if (friends.isPending || incoming.isPending) return <ListSkeleton rows={4} />;
  if (friends.isError || incoming.isError) {
    return <ErrorState message={t("friends:section.error")} onRetry={() => void Promise.all([friends.refetch(), incoming.refetch()])} />;
  }

  return (
    <View className="gap-6">
      {notice ? <Notice tone="bad">{notice}</Notice> : null}

      <Group title={t("friends:section.incoming")}>
        {incoming.data.length === 0 ? <Text className="p-4 text-sm text-fg-muted">{t("friends:section.incomingEmpty")}</Text> : null}
        {incoming.data.map((r) => (
          <Person key={r.id} name={nameOf(r.name)} avatarUrl={r.avatarUrl} sub={t("friends:section.asked", { when: dayOf(r.createdAt) })}>
            <Button size="sm" variant="secondary" disabled={act.isPending} label={t("friends:button.decline")} onPress={() => act.mutate({ action: "decline", id: r.id })} />
            <Button size="sm" disabled={act.isPending} label={t("friends:button.accept")} onPress={() => act.mutate({ action: "accept", id: r.id })} />
          </Person>
        ))}
      </Group>

      <Group title={t("friends:section.friends")}>
        {all.length === 0 ? (
          <EmptyState
            lucide={Users}
            title={t("friends:section.empty")}
            body={t("friends:section.emptyText")}
            action={<Button variant="tactile" className="mt-2" label={t("friends:section.toCampus")} onPress={() => router.push("/campus")} />}
          />
        ) : (
          <>
            <View className="flex-row items-center gap-2 border-b border-line px-4">
              <Search size={16} color={colors.fgSubtle} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                accessibilityLabel={t("friends:section.search")}
                placeholder={t("friends:section.searchPlaceholder")}
                placeholderTextColor={colors.fgSubtle}
                className="min-h-12 flex-1 font-sans text-sm text-fg"
              />
            </View>
            {shown.length === 0 ? <Text className="p-4 text-sm text-fg-muted">{t("friends:section.searchEmpty", { q: query.trim() })}</Text> : null}
            {shown.map((f) => (
              <Person key={f.userId} name={nameOf(f.name)} avatarUrl={f.avatarUrl} sub={t("friends:section.since", { date: dayOf(f.since) })}>
                <Button size="sm" variant="secondary" disabled={act.isPending} label={t("friends:button.unfriend")} onPress={() => unfriend(f.userId, nameOf(f.name))} />
              </Person>
            ))}
            {friends.hasNextPage ? <Button variant="link" label={t("common:pagination.more")} loading={friends.isFetchingNextPage} onPress={() => void friends.fetchNextPage()} /> : null}
          </>
        )}
      </Group>

      {outgoing.data?.length ? (
        <Group title={t("friends:section.outgoing")}>
          {outgoing.data.map((r) => (
            <Person key={r.id} name={nameOf(r.name)} avatarUrl={r.avatarUrl} sub={t("friends:section.asked", { when: dayOf(r.createdAt) })}>
              <Button size="sm" variant="secondary" disabled={act.isPending} label={t("friends:button.cancel")} onPress={() => act.mutate({ action: "cancel", id: r.id })} />
            </Person>
          ))}
        </Group>
      ) : null}
    </View>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 font-sans-bold text-sm text-fg">{title}</Text>
      <View className="overflow-hidden rounded-xl bg-surface">{children}</View>
    </View>
  );
}

function Person({ name, avatarUrl, sub, children }: { name: string; avatarUrl: string | null; sub: string; children: React.ReactNode }) {
  return (
    <View className="min-h-16 flex-row items-center gap-3 px-4 py-3">
      {avatarUrl ? <RoundImage uri={avatarUrl} size={40} ring="border-transparent" /> : <Avatar name={name} size={40} />}
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-sans-bold text-sm">{name}</Text>
        <Text numberOfLines={1} className="font-sans-semibold text-xs text-fg-subtle">{sub}</Text>
      </View>
      <View className="flex-row gap-2">{children}</View>
    </View>
  );
}
