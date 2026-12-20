import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CartApi, VoucherApi, WishlistApi } from "@/shared/api/endpoints/commerce-api";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { toApiError } from "@/shared/api/errors";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type { CartLine, CourseResponse, WishlistItemResponse } from "@/shared/types";
import { useUndoable } from "@/shared/ui";
import { rootKeys } from "@/shared/query/keys";

/** ["cart", ...] also covers the header badge (["cart", "count"]). */
export const cartKeys = {
  lines: ["cart", "lines"] as const,
  count: ["cart", "count"] as const,
  items: ["cart", "items"] as const,
  voucher: (code: string, signature: string) => ["cart", "voucher", code, signature] as const,
  wishlist: ["wishlist", "lines"] as const,
};

export type WishLine = WishlistItemResponse & { course?: CourseResponse };

export function useCartLines({ refreshOnOpen = false } = {}) {
  return useQuery({
    queryKey: cartKeys.lines,
    queryFn: CartApi.getCartLines,
    refetchOnMount: refreshOnOpen ? "always" : true,
  });
}

/** The number on the cart button. */
export function useCartCount() {
  return useQuery({ queryKey: cartKeys.count, queryFn: async () => (await CartApi.getCart()).data?.length ?? 0 });
}

export function useWishlistLines() {
  return useQuery({
    queryKey: cartKeys.wishlist,
    queryFn: async (): Promise<WishLine[]> => {
      const items = (await WishlistApi.getWishlist()).data ?? [];
      const courses = await fetchCoursesById(items.map((i) => i.courseId)).catch(() => new Map<string, CourseResponse>());
      return items.map((item) => ({ ...item, course: courses.get(item.courseId) }));
    },
    retry: false,
  });
}

/** Only explicit, non-empty selections may reach commerce. An empty array means the whole cart there. */
export function selectedCourseIds(lines: CartLine[]) {
  return lines.map((line) => line.courseId).sort();
}

const acceptedCodes = new Set<string>();

/** True when the code was accepted once: if it fails now, the voucher "dropped" rather than was "wrong". */
export function voucherWasAccepted(code: string) {
  return acceptedCodes.has(code);
}

export function forgetVoucher(code: string) {
  acceptedCodes.delete(code);
}

/** The voucher preview, re-checked whenever the cart changes. */
export function useVoucherPreview(code: string | null, courseIds: string[]) {
  return useQuery({
    queryKey: cartKeys.voucher(code ?? "", courseIds.join(",")),
    queryFn: async () => {
      if (!code || !courseIds.length) throw new Error("Missing voucher or selection");
      const preview = (await VoucherApi.preview(code, courseIds)).data;
      if (!preview) throw new Error("Missing voucher preview");
      acceptedCodes.add(code);
      return preview;
    },
    enabled: Boolean(code) && courseIds.length > 0,
    staleTime: 0,
    retry: false,
  });
}

/** The price a line is sold at, and the course's list price when it is higher. */
export function priceOf(line: { price: number | null; course?: CourseResponse }) {
  const price = line.price ?? line.course?.discountedPrice ?? line.course?.price ?? 0;
  const list = line.course?.price;
  return { price, was: list != null && list > price ? list : null };
}

export function titleOf(line: { title: string | null; course?: CourseResponse }, fallback: string) {
  return line.title || line.course?.title || fallback;
}

const checkoutKeys = new Map<string, string>();

/** Reuse the same key for retries of this buyer, cart rows and voucher in this app session. */
export function checkoutKey(signature: string) {
  let key = checkoutKeys.get(signature);
  if (!key) {
    key = newIdempotencyKey();
    checkoutKeys.set(signature, key);
  }
  return key;
}

export function clearCheckoutKey(signature: string) {
  checkoutKeys.delete(signature);
}

const VOUCHER_CODES = ["VOUCHER_EXPIRED", "VOUCHER_NOT_ACTIVE", "VOUCHER_MIN_PURCHASE_NOT_MET", "VOUCHER_OUT_OF_STOCK", "VOUCHER_INVALID", "COURSE_UNAVAILABLE_FOR_PURCHASE"];

export function isVoucherError(error: unknown) {
  const code = toApiError(error)?.code;
  return Boolean(code && code.startsWith("VOUCHER_"));
}

/** The i18n key (namespace `cart`) of the line under the voucher box for a failed preview or checkout. */
export function voucherErrorKey(error: unknown) {
  const apiError = toApiError(error);
  if (apiError?.status === 404) return "voucher.errors.notFound";
  if (apiError?.code && VOUCHER_CODES.includes(apiError.code)) return `voucher.errors.${apiError.code}`;
  return "voucher.errors.other";
}

export type AddResult = "added" | "owned" | "stopped" | "failed";

/** Cart and wishlist mutations; each refreshes the cart, the badge and the wishlist. */
export function useCartActions() {
  const queryClient = useQueryClient();
  const { t } = useTranslation("cart");
  const undoable = useUndoable();
  const [busy, setBusy] = useState<string | null>(null);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: rootKeys.cart }),
      queryClient.invalidateQueries({ queryKey: rootKeys.wishlist }),
    ]);
  }

  async function run(id: string, work: () => Promise<unknown>) {
    setBusy(id);
    try {
      await work();
      return true;
    } catch {
      return false;
    } finally {
      setBusy(null);
      await refresh();
    }
  }

  /** Adds one course; "added" also covers a course that was already in the cart (409). */
  async function add(courseId: string, quiet = false): Promise<AddResult> {
    setBusy(courseId);
    try {
      await CartApi.addToCart(courseId);
      return "added";
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError?.code === "COURSE_ALREADY_OWNED") return "owned";
      if (apiError?.status === 409) return "added";
      if (apiError?.code === "COURSE_UNAVAILABLE_FOR_PURCHASE") return "stopped";
      return "failed";
    } finally {
      setBusy(null);
      if (!quiet) await refresh();
    }
  }

  /** Takes `item` out of the list cached under `key` now, and puts it back at its place on undo. */
  function lift<T extends { courseId: string }>(key: readonly unknown[], item: T) {
    const index = Math.max(0, (queryClient.getQueryData<T[]>(key) ?? []).findIndex((x) => x.courseId === item.courseId));
    return {
      apply: () => {
        void queryClient.cancelQueries({ queryKey: key });
        queryClient.setQueryData<T[]>(key, (old) => old?.filter((x) => x.courseId !== item.courseId));
      },
      revert: () => {
        queryClient.setQueryData<T[]>(key, (old) => (old && !old.some((x) => x.courseId === item.courseId) ? [...old.slice(0, index), item, ...old.slice(index)] : old));
      },
    };
  }

  /** Removes a cart line behind an undo snackbar; `toWishlist` saves the course first (the swipe's "move"). */
  function removeUndoable(line: CartLine, toWishlist = false) {
    undoable.run({
      message: toWishlist ? t("toast.wishedMove") : t("toast.removed"),
      ...lift(cartKeys.lines, line),
      commit: async () => {
        try {
          if (toWishlist) await WishlistApi.addToWishlist(line.courseId).catch((error) => { if (toApiError(error)?.status !== 409) throw error; });
          await CartApi.removeFromCart(line.courseId);
        } finally {
          await refresh();
        }
      },
    });
  }

  /** Takes a course off the wishlist behind an undo snackbar. */
  function unwishUndoable(item: WishLine) {
    undoable.run({
      message: t("toast.unwished"),
      ...lift(cartKeys.wishlist, item),
      commit: async () => {
        try {
          await WishlistApi.removeFromWishlist(item.courseId);
        } finally {
          await refresh();
        }
      },
    });
  }

  return {
    busy,
    refresh,
    add,
    removeUndoable,
    unwishUndoable,
    remove: (courseId: string) => run(`remove:${courseId}`, () => CartApi.removeFromCart(courseId)),
    toggleWish: (courseId: string, wished: boolean) =>
      run(`wish:${courseId}`, () => (wished ? WishlistApi.removeFromWishlist(courseId) : WishlistApi.addToWishlist(courseId))),
  };
}
