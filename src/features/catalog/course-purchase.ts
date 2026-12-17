import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCartActions } from "@/features/cart/cart-data";
import { WishlistApi } from "@/shared/api/endpoints/commerce-api";
import { wishlistKeys } from "@/shared/query/keys";

/** The page's cart and wishlist actions and the one notice they leave when they fail. */
export function useCoursePurchase(courseId: string, inCart: boolean, wishlisted: boolean) {
  const { t } = useTranslation(["course", "common", "cart"]);
  const router = useRouter();
  const queryClient = useQueryClient();
  const actions = useCartActions();
  const [notice, setNotice] = useState<string | null>(null);

  async function addToCart() {
    setNotice(null);
    const result = await actions.add(courseId);
    if (result === "owned") setNotice(t("cart:toast.owned"));
    else if (result === "stopped") setNotice(t("cart:toast.stopped"));
    else if (result === "failed") setNotice(t("common:toast.addToCartFailed"));
    return result === "added";
  }

  async function buyNow() {
    // checkout covers the whole cart, so "buy now" = make sure it is in the cart, then check out
    if (inCart || (await addToCart())) router.push("/checkout");
  }

  async function toggleWishlist() {
    try {
      if (wishlisted) await WishlistApi.removeFromWishlist(courseId);
      else await WishlistApi.addToWishlist(courseId);
      await queryClient.invalidateQueries({ queryKey: wishlistKeys.all });
    } catch {
      setNotice(t("course:bar.wishlistFailed"));
    }
  }

  function remove() {
    void actions.remove(courseId).then((ok) => !ok && setNotice(t("course:bar.removeFailed")));
  }

  return { notice, busy: actions.busy !== null, addToCart, buyNow, toggleWishlist, remove };
}
