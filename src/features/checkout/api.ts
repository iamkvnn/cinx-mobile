import * as WebBrowser from "expo-web-browser";
import { apiClient } from "@/shared/api/client";
import type { ApiResponse, PaymentLinkResponse, PaymentProvider } from "@/shared/types";

/** The three tiles on the payment picker; each is one gateway behind the order's payment link. */
export type PaymentMethod = "vnpay" | "momo" | "card";

export const PROVIDER_OF: Record<PaymentMethod, PaymentProvider> = {
  vnpay: "VNPAY",
  momo: "MOMO",
  card: "STRIPE",
};

/** Only a mobile return URL can bring the browser session back to this app. */
export function createMobilePayment(orderId: string, provider: PaymentProvider): Promise<ApiResponse<PaymentLinkResponse>> {
  return apiClient.post(`/api/v1/orders/${orderId}/payments`, { provider, client: "MOBILE" });
}

/**
 * Creates the payment and opens it in the system browser. Resolves when the browser closes, whatever the
 * result: the app then reads the order from the server, never from what came back here.
 */
export async function openPayment(orderId: string, method: PaymentMethod) {
  const link = (await createMobilePayment(orderId, PROVIDER_OF[method])).data;
  if (!link?.paymentUrl) throw new Error("no payment link");
  await WebBrowser.openAuthSessionAsync(link.paymentUrl, `cinx://orders/${orderId}`);
}
