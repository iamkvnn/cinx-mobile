import * as WebBrowser from "expo-web-browser";
import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders, newIdempotencyKey } from "@/shared/api/idempotency";
import type { ApiResponse, PaymentLinkResponse, PaymentProvider } from "@/shared/types";

/** The three tiles on the payment picker; each is one gateway behind the order's payment link. */
export type PaymentMethod = "vnpay" | "momo" | "card";

export const PROVIDER_OF: Record<PaymentMethod, PaymentProvider> = {
  vnpay: "VNPAY",
  momo: "MOMO",
  card: "STRIPE",
};

const paymentKeys = new Map<string, string>();

/**
 * A payment link for my own PENDING order, marked as a mobile payment so the gateway returns to the
 * web bridge page (`/payment/app-return`), which opens `cinx://orders/{id}`. The key is reused for a retry
 * of the same order and gateway.
 */
export function createMobilePayment(orderId: string, provider: PaymentProvider): Promise<ApiResponse<PaymentLinkResponse>> {
  const slot = `${orderId}:${provider}`;
  let key = paymentKeys.get(slot);
  if (!key) {
    key = newIdempotencyKey();
    paymentKeys.set(slot, key);
  }
  return apiClient.post(`/api/v1/orders/${orderId}/payments`, { provider, client: "MOBILE" }, { headers: idempotencyHeaders(key) });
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
