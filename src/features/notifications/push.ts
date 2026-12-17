import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { useEffect } from "react";
import { Platform } from "react-native";
import { onBeforeSignOut, useAuthStore } from "@/features/auth";
import { UserApi } from "@/shared/api/endpoints/user-api";
import i18n from "@/shared/i18n";
import { unregisterDeviceToken } from "./api";
import { usePushState } from "./push-state";

export const CHANNEL_ID = "default";

// a notification that arrives while the app is open still shows as a banner
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Remote push needs an Android device and a development or release build: Expo Go and iOS have no FCM token here. */
function pushSupported() {
  return Platform.OS === "android" && Device.isDevice && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
}

export async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t("mEngage:push.channel"),
    importance: AndroidImportance.HIGH,
  });
}

/** Asks for the permission when it is still open; true when notifications may be shown. */
export async function ensurePermission() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function registerToken(token: string) {
  await UserApi.saveDeviceToken({ fcmToken: token, deviceInfo: `${Device.modelName ?? "Android"} (Android ${Device.osVersion ?? "?"})` });
  usePushState.getState().set(token);
}

async function registerForPush() {
  if (!pushSupported()) return;
  await ensureChannel();
  if (!(await ensurePermission())) return;
  const { data } = await Notifications.getDevicePushTokenAsync();
  await registerToken(String(data));
}

async function unregisterThisDevice() {
  const token = usePushState.getState().token;
  if (!token) return;
  await unregisterDeviceToken(token);
  usePushState.getState().set(null);
}

/**
 * Android push: on sign-in asks for the permission and registers the FCM token, on sign-out removes it first (the
 * token must still be valid to authorize that call). Any failure, such as a build without google-services.json, is
 * logged and the app carries on without push.
 */
export function usePushRegistration() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  useEffect(() => {
    if (!signedIn) return;
    registerForPush().catch((error) => console.warn("push registration skipped", error));
    const off = onBeforeSignOut(() => unregisterThisDevice().catch((error) => console.warn("push unregister failed", error)));
    let subscription: Notifications.EventSubscription | undefined;
    if (pushSupported()) {
      subscription = Notifications.addPushTokenListener((next) => {
        registerToken(String(next.data)).catch((error) => console.warn("push token refresh failed", error));
      });
    }
    return () => {
      off();
      subscription?.remove();
    };
  }, [signedIn]);
}
