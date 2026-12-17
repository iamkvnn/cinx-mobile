import { randomUUID } from "expo-crypto";

/** A fresh key per logical command; reuse the same key when retrying that command. */
export function newIdempotencyKey() {
  return randomUUID();
}

export function idempotencyHeaders(key: string = newIdempotencyKey()) {
  return { "Idempotency-Key": key };
}
