import { http } from "@/shared/api/http";

/** DELETE /api/v1/notifications/device-tokens: stops pushes of this account to this device (204 even when already gone). */
export async function unregisterDeviceToken(token: string) {
  // the shared apiClient.delete takes no body, and this endpoint reads the token from one
  await http.delete("/api/v1/notifications/device-tokens", { data: { token }, authMode: true });
}
