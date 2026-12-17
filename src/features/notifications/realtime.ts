import { Client } from "@stomp/stompjs";
import { useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { freshAccessToken, useAuthStore } from "@/features/auth";
import { env } from "@/shared/config/env";
import type { UserNotificationResponse } from "@/shared/types";
import { notificationKeys } from "./data";
import { ensureChannel } from "./push";
import { usePushState } from "./push-state";

function socketUrl() {
  const url = new URL(env.apiUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws/notifications";
  return url.toString();
}

/**
 * Live notifications over STOMP (the notification service, `/ws/notifications` through the gateway), like the web
 * bell. A push refetches the list and the count; on a device without remote push it also shows a local banner.
 */
export function useNotificationsRealtime() {
  const queryClient = useQueryClient();
  const signedIn = useAuthStore((s) => s.status === "authenticated");

  useEffect(() => {
    if (!signedIn) return;
    const client: Client = new Client({
      brokerURL: socketUrl(),
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      // React Native's WebSocket needs binary frames and a terminator that STOMP.js would otherwise miss
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
      // a fresh token on every (re)connect
      beforeConnect: async () => {
        const token = await freshAccessToken();
        client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
      },
      onConnect: () => {
        client.subscribe("/user/queue/notifications", (message) => {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
          // a device with remote push already shows this one
          if (usePushState.getState().registered) return;
          try {
            const note = JSON.parse(message.body) as UserNotificationResponse;
            if (!note.title) return;
            void ensureChannel()
              .then(() => Notifications.scheduleNotificationAsync({ content: { title: note.title, body: note.message ?? "", data: { type: note.type, referenceId: note.referenceId, actionUrl: note.actionUrl } }, trigger: null }))
              .catch(() => undefined);
          } catch (error) {
            console.warn("bad notification payload", error);
          }
        });
      },
      onStompError: (frame) => console.warn("STOMP error", frame.headers.message),
    });
    client.activate();
    return () => {
      void client.deactivate();
    };
  }, [signedIn, queryClient]);
}
