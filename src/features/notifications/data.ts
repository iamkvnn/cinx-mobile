import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/features/auth";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import type { UserNotificationResponse } from "@/shared/types";
import { useUndoable } from "@/shared/ui";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: (unreadOnly: boolean) => ["notifications", "list", unreadOnly] as const,
  unread: ["notifications", "unread-count"] as const,
};

const PAGE = 20;

/** The server's unread count, for the bell; the realtime channel and the actions below keep it fresh. */
export function useUnreadCount() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  return useQuery({
    queryKey: notificationKeys.unread,
    queryFn: async () => (await NotificationApi.countUnreadNotifications()).data ?? 0,
    enabled: signedIn,
    staleTime: 30_000,
    refetchInterval: 120_000,
    retry: false,
  });
}

/** Notifications 20 at a time, newest first; `unreadOnly` asks the server for the unread ones. */
export function useNotificationPages(unreadOnly: boolean) {
  const pages = useInfiniteQuery({
    queryKey: notificationKeys.list(unreadOnly),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => NotificationApi.getNotifications({ page: pageParam, size: PAGE, isRead: unreadOnly ? false : undefined }),
    getNextPageParam: (last, all) => (all.length < (last.meta?.totalPages ?? 1) ? all.length + 1 : undefined),
  });
  return { pages, items: (pages.data?.pages ?? []).flatMap((p) => p.data ?? []) };
}

/** Read toggles, delete and read-all, each followed by a refetch of the list and the count. */
export function useNotificationActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  const toggle = useMutation({ mutationFn: (id: string) => NotificationApi.toggleRead(id), onSettled: refresh });
  const remove = useMutation({ mutationFn: (id: string) => NotificationApi.deleteNotification(id), onSettled: refresh });
  const readAll = useMutation({ mutationFn: () => NotificationApi.markAllAsRead(), onSettled: refresh });

  const { t } = useTranslation("common");
  const undoable = useUndoable();
  type Pages = { pages: { data?: UserNotificationResponse[] }[] } | undefined;
  const lists = () => queryClient.getQueriesData<Pages>({ queryKey: ["notifications", "list"] });

  // optimistic: edit every cached list and the unread count; the real request goes out when the undo window closes
  function snapshot() {
    return { lists: lists(), unread: queryClient.getQueryData<number>(notificationKeys.unread) };
  }
  function restore(before: ReturnType<typeof snapshot>) {
    for (const [key, data] of before.lists) queryClient.setQueryData(key, data);
    queryClient.setQueryData(notificationKeys.unread, before.unread);
  }
  function edit(update: (n: UserNotificationResponse) => UserNotificationResponse | null, unreadDelta: number) {
    void queryClient.cancelQueries({ queryKey: notificationKeys.all });
    queryClient.setQueriesData<Pages>({ queryKey: ["notifications", "list"] }, (old) => old && {
      ...old,
      pages: old.pages.map((p) => ({ ...p, data: (p.data ?? []).map(update).filter((n): n is UserNotificationResponse => n !== null) })),
    });
    queryClient.setQueryData<number | undefined>(notificationKeys.unread, (old) => (old === undefined ? old : Math.max(0, old + unreadDelta)));
  }

  /** Deletes a notification behind an undo snackbar (no confirm dialog). */
  function removeUndoable(note: UserNotificationResponse) {
    const before = snapshot();
    undoable.run({
      message: t("notifications.deleted"),
      apply: () => edit((x) => (x.id === note.id ? null : x), note.isRead ? 0 : -1),
      revert: () => restore(before),
      commit: async () => {
        try {
          await NotificationApi.deleteNotification(note.id!);
        } finally {
          await refresh();
        }
      },
    });
  }

  /** Marks everything read behind an undo snackbar. */
  function readAllUndoable(unread: number) {
    const before = snapshot();
    undoable.run({
      message: t("notifications.allReadDone"),
      apply: () => edit((x) => ({ ...x, isRead: true }), -unread),
      revert: () => restore(before),
      commit: async () => {
        try {
          await NotificationApi.markAllAsRead();
        } finally {
          await refresh();
        }
      },
    });
  }

  return { toggle, remove, readAll, removeUndoable, readAllUndoable };
}
