import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { usePushRegistration } from "./push";
import { useNotificationsRealtime } from "./realtime";
import { notificationRoute, type NoteLike } from "./targets";

/** Opens the screen a tapped notification (remote push, banner or study reminder) points at; the list when it has none. */
function useNotificationTaps() {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = response.notification.request.content.data as NoteLike | undefined;
    router.push((data ? notificationRoute(data) : null) ?? ("/notifications" as never));
  }, [response, router]);
}

/** Mount once in the signed-in layout: push registration, realtime notifications and tap handling. Renders nothing. */
export function NotificationsBootstrap() {
  usePushRegistration();
  useNotificationsRealtime();
  useNotificationTaps();
  return null;
}
