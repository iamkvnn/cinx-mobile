import { useRouter } from "expo-router";
import {
  CheckCheck,
  Ellipsis,
  ExternalLink,
  Mail,
  Check,
  Trash,
  BellOff,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import type { UserNotificationResponse } from "@/shared/types";
import {
  Button,
  colors,
  EmptyState,
  ErrorState,
  Icon,
  ListGroup,
  ListSkeleton,
  Screen,
  Segmented,
  Sheet,
  SwipeRow,
  Text,
  useCollapsingHeader,
  type LucideIcon,
  Chip,
} from "@/shared/ui";
import { useNotificationActions, useNotificationPages } from "./data";
import {
  dayGroupOf,
  KIND_LOOK,
  KIND_ORDER,
  kindOf,
  type DayGroup,
  type NoteKind,
} from "./kinds";
import { notificationRoute } from "./targets";
import { getNotificationText } from "./text";
import { agoLabel } from "./time";

type ReadFilter = "all" | "unread";
type Row =
  | { kind: "header"; key: string; label: string }
  | { kind: "note"; key: string; note: UserNotificationResponse };

/**
 * The learner's notification inbox as the web's triage list: filter chips with counts, rows grouped by day with the
 * kind's tinted tile and an unread dot, a menu per row, and a tap that opens the target.
 */
export function NotificationsScreen() {
  const { t } = useTranslation(["profile", "common"]);
  const router = useRouter();
  // the read switch is a Segmented (two options); the kinds, too many to fit one, stay chips that narrow it
  const [read, setRead] = useState<ReadFilter>("all");
  const [kind, setKind] = useState<NoteKind | null>(null);
  const [menu, setMenu] = useState<UserNotificationResponse | null>(null);
  const { pages, items } = useNotificationPages(false);
  const { toggle, removeUndoable, readAllUndoable } = useNotificationActions();
  const unread = items.filter((n) => !n.isRead).length;
  const subtitle = unread ? t("profile:notifications.meta", { n: unread }) : t("profile:notifications.metaNone");
  const large = useCollapsingHeader(t("common:notifications.title"), { subtitle });
  const LargeTitle = large.LargeTitle;

  const kinds = useMemo(
    () =>
      KIND_ORDER.map((k) => ({
        k,
        n: items.filter((x) => kindOf(x) === k).length,
      })).filter((x) => x.n > 0),
    [items],
  );
  const shown = useMemo(
    () =>
      items.filter(
        (n) => (read === "all" || !n.isRead) && (!kind || kindOf(n) === kind),
      ),
    [items, read, kind],
  );

  const rows = useMemo<Row[]>(() => {
    const now = new Date();
    const out: Row[] = [];
    let group: DayGroup | null = null;
    for (const note of shown) {
      const g = dayGroupOf(note.sentAt, now);
      if (g !== group) {
        group = g;
        const count = shown.filter(
          (n) => dayGroupOf(n.sentAt, now) === g,
        ).length;
        out.push({
          kind: "header",
          key: `h-${g}`,
          label: `${t(`profile:v2.notes.day.${g}`)} · ${count}`,
        });
      }
      out.push({ kind: "note", key: note.id ?? `n-${out.length}`, note });
    }
    return out;
  }, [shown, t]);

  function open(note: UserNotificationResponse) {
    if (note.id && !note.isRead) toggle.mutate(note.id);
    const route = notificationRoute(note);
    if (route) router.push(route as never);
  }

  const empty = pages.isPending || pages.isError || items.length === 0;
  const state = pages.isPending ? (
    <View className="p-4">
      <ListSkeleton rows={5} />
    </View>
  ) : pages.isError ? (
    <View className="p-4">
      <ErrorState message={t("profile:notifications.error")} onRetry={() => void pages.refetch()} />
    </View>
  ) : (
    <View className="p-4">
      <EmptyState lucide={BellOff} title={t("profile:notifications.empty")} body={t("profile:notifications.emptyText")} />
    </View>
  );

  const list = (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      onScroll={large.onScroll}
      scrollEventThrottle={large.scrollEventThrottle}
      refreshing={pages.isRefetching && !pages.isFetchingNextPage}
      onRefresh={() => void pages.refetch()}
      onEndReached={() => pages.hasNextPage && !pages.isFetchingNextPage && void pages.fetchNextPage()}
      onEndReachedThreshold={0.4}
      contentContainerClassName="pb-10"
      ListHeaderComponent={
        <View className="gap-3 pb-3">
          <View className="px-4">
            <LargeTitle />
          </View>
          {unread ? (
            <View className="flex-row px-4">
              <Button
                variant="secondary"
                size="sm"
                icon={CheckCheck}
                label={t("profile:notifications.readAll")}
                onPress={() => readAllUndoable(unread)}
              />
            </View>
          ) : null}
          <View className="px-4">
            <Segmented<ReadFilter>
              value={read}
              onChange={setRead}
              accessibilityLabel={t("profile:v2.notes.filter")}
              options={[
                { value: "all", label: t("profile:notifications.all"), count: items.length },
                { value: "unread", label: t("profile:notifications.unread"), count: unread },
              ]}
            />
          </View>
          {kinds.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="items-center gap-2 px-4"
              accessibilityLabel={t("profile:v2.notes.filter")}
            >
              {kinds.map(({ k, n }) => (
                <Chip
                  key={k}
                  label={t(`profile:v2.notes.kind.${k}`)}
                  count={n}
                  selected={kind === k}
                  onPress={() => setKind(kind === k ? null : k)}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <View className="mx-4 items-center gap-3 rounded-xl bg-surface px-6 py-10">
          <Text className="font-sans-extrabold text-lg">
            {read === "unread" && !kind
              ? t("profile:notifications.allRead")
              : t("profile:v2.notes.filterEmpty")}
          </Text>
          {read === "unread" && !kind ? (
            <Text className="font-sans text-center text-sm text-fg-muted">
              {t("profile:v2.notes.allReadText")}
            </Text>
          ) : (
            <Button
              variant="secondary"
              label={t("profile:v2.notes.clearFilter")}
              onPress={() => {
                setRead("all");
                setKind(null);
              }}
            />
          )}
        </View>
      }
      ListFooterComponent={
        pages.isFetchingNextPage ? (
          <ActivityIndicator className="py-4" color={colors.brand} />
        ) : undefined
      }
      renderItem={({ item, index }) => {
        // the inset grouped surface is drawn per row, so its rounded ends come from the first and last row
        const first = index === 0;
        const last = index === rows.length - 1;
        return (
          <View
            className={`mx-4 overflow-hidden bg-surface ${first ? "rounded-t-xl pt-0" : ""} ${last ? "rounded-b-xl pb-2" : ""}`}
          >
            {item.kind === "header" ? (
              <Text className="px-5 pb-1 pt-4 font-sans-bold text-xs uppercase tracking-wider text-fg-subtle">
                {item.label}
              </Text>
            ) : (
              <SwipeRow
                leading={[
                  {
                    label: item.note.isRead ? t("common:notifications.swipeUnread") : t("common:notifications.swipeRead"),
                    icon: item.note.isRead ? Mail : Check,
                    tone: "brand",
                    onAction: () => item.note.id && toggle.mutate(item.note.id),
                  },
                ]}
                trailing={[
                  {
                    label: t("common:notifications.swipeDelete"),
                    icon: Trash,
                    tone: "danger",
                    onAction: () => removeUndoable(item.note),
                  },
                ]}
              >
                <NoteRow
                  note={item.note}
                  onOpen={() => open(item.note)}
                  onMore={() => setMenu(item.note)}
                />
              </SwipeRow>
            )}
          </View>
        );
      }}
    />
  );

  return (
    // the large title belongs to the list: loading, error and empty keep the plain bar title
    <Screen
      scroll={false}
      title={empty ? t("common:notifications.title") : undefined}
      subtitle={empty ? subtitle : undefined}
    >
      {empty ? state : (
        <>
          {large.header}
          {list}
        </>
      )}

      <Sheet
        open={menu !== null}
        onClose={() => setMenu(null)}
        title={menu ? getNotificationText(menu).title : ""}
      >
        {menu ? (
          <ListGroup plain inset={48} end={17.5}>
            <MenuItem
              icon={ExternalLink}
              label={t("profile:v2.notes.open")}
              disabled={!notificationRoute(menu)}
              onPress={() => {
                open(menu);
                setMenu(null);
              }}
            />
            <MenuItem
              icon={menu.isRead ? Mail : Check}
              label={
                menu.isRead
                  ? t("profile:notifications.markUnread")
                  : t("profile:notifications.markRead")
              }
              onPress={() => {
                if (menu.id) toggle.mutate(menu.id);
                setMenu(null);
              }}
            />
            <MenuItem
              icon={Trash}
              label={t("profile:notifications.delete")}
              danger
              onPress={() => {
                const note = menu;
                setMenu(null);
                removeUndoable(note);
              }}
            />
          </ListGroup>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function MenuItem({
  icon,
  label,
  onPress,
  danger,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-3 px-5 active:bg-soft ${disabled ? "opacity-40" : ""}`}
    >
      <Icon
        icon={icon}
        size={18}
        color={danger ? colors.bad : colors.fgMuted}
      />
      <Text className={`font-sans-semibold ${danger ? "text-bad-strong" : ""}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function NoteRow({
  note,
  onOpen,
  onMore,
}: {
  note: UserNotificationResponse;
  onOpen: () => void;
  onMore: () => void;
}) {
  const { t, i18n } = useTranslation(["profile", "common"]);
  const kind = kindOf(note);
  const look = KIND_LOOK[kind];
  const { title, message } = getNotificationText(note);
  const unread = !note.isRead;
  return (
    <View
      className={`mx-2 mt-0.5 flex-row items-start rounded-md ${unread ? "bg-brand-subtle/40" : ""}`}
    >
      <Pressable
        accessibilityRole="button"
        onPress={onOpen}
        className="flex-1 flex-row items-start gap-3 rounded-md p-3 active:bg-soft"
      >
        <View
          className={`size-9 items-center justify-center rounded-md ${look.tile}`}
        >
          <Icon icon={look.icon} size={16} color={look.color} />
          {unread ? (
            <View className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-surface bg-brand" />
          ) : null}
        </View>
        <View className="flex-1 gap-0.5">
          <Text
            numberOfLines={2}
            className={`font-sans leading-snug ${unread ? "font-sans-bold" : "font-sans-semibold"}`}
          >
            {title}
          </Text>
          {message ? (
            <Text
              numberOfLines={2}
              className="font-sans text-sm leading-snug text-fg-muted"
            >
              {message}
            </Text>
          ) : null}
          <Text className="pt-0.5 font-sans-semibold text-xs text-fg-subtle">
            {t(`profile:v2.notes.kind.${kind}`)} ·{" "}
            {agoLabel(t, i18n.language, note.sentAt)}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("profile:v2.notes.more")}
        hitSlop={4}
        onPress={onMore}
        className="size-11 items-center justify-center"
      >
        <Ellipsis size={18} color={colors.fgMuted} />
      </Pressable>
    </View>
  );
}
