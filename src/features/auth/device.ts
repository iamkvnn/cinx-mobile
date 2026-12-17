import * as Device from "expo-device";
import { Platform } from "react-native";
import type { DeviceFields } from "@/shared/api/auth-types";

/** "iPhone 17 Pro": what the devices list shows for this phone. */
export function deviceName() {
  return Device.modelName ?? Device.deviceName ?? (Platform.OS === "ios" ? "iPhone" : "Android");
}

/** The fields every sign-in sends. */
export function mobileDevice(): DeviceFields {
  return { client: "mobile", deviceName: deviceName() };
}
