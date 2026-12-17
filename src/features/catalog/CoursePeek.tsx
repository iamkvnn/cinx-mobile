import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ExternalLink, Heart, Share2, ShoppingCart } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Modal, Pressable, Share, Text as RNText, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeOut, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, ZoomIn } from "react-native-reanimated";
import { useAuthStore } from "@/features/auth";
import { cartKeys, useCartActions } from "@/features/cart/cart-data";
import { env } from "@/shared/config/env";
import { CartApi, WishlistApi } from "@/shared/api/endpoints/commerce-api";
import type { CourseResponse } from "@/shared/types";
import { colors, Icon, useUndoable, type LucideIcon } from "@/shared/ui";
import { haptic } from "@/shared/ui/motion";
import { wishlistKeys } from "@/shared/query/keys";

export type Rect = { x: number; y: number; w: number; h: number };

const LIFT = 1.04;
const MENU_W = 248;
const ITEM_H = 52;
const GAP = 14;
const EDGE = 12;

/**
 * Long-press on a course card: the card lifts above a dimmed screen and an Android-style menu opens beside it (open,
 * save, add to cart, share). `children` is the card's own content, drawn again at its place so it can rise.
 */
export function CoursePeek({ rect, onClose, course, owned, className, children }: { rect: Rect | null; onClose: () => void; course: CourseResponse; owned: boolean; className: string; children: ReactNode }) {
  if (!rect) return null;
  return (
    <PeekBody rect={rect} onClose={onClose} course={course} owned={owned} className={className}>
      {children}
    </PeekBody>
  );
}

function PeekBody({ rect, onClose, course, owned, className, children }: { rect: Rect; onClose: () => void; course: CourseResponse; owned: boolean; className: string; children: ReactNode }) {
  const { t } = useTranslation(["catalog", "common", "cart"]);
  const router = useRouter();
  const queryClient = useQueryClient();
  const undoable = useUndoable();
  const actions = useCartActions();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const id = course.id!;

  const cart = useQuery({ queryKey: cartKeys.items, queryFn: async () => (await CartApi.getCart()).data ?? [], enabled: signedIn, retry: false });
  const wishlist = useQuery({ queryKey: wishlistKeys.items, queryFn: async () => (await WishlistApi.getWishlist()).data ?? [], enabled: signedIn, retry: false });
  const wished = Boolean(wishlist.data?.some((w) => w.courseId === id));
  const canAdd = signedIn && !owned && !cart.data?.some((l) => l.courseId === id);

  const scale = useSharedValue(1);
  useEffect(() => {
    scale.set(reduced ? 1 : withSpring(LIFT, { damping: 16, stiffness: 260, mass: 0.7 }));
  }, [reduced, scale]);
  const lifted = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const items: { key: string; icon: LucideIcon; label: string; fill?: boolean; onPress: () => void }[] = [
    { key: "open", icon: ExternalLink, label: t("catalog:cardMenu.open"), onPress: () => router.push({ pathname: "/courses/[id]", params: { id } }) },
    ...(signedIn
      ? [{
          key: "wish",
          icon: Heart,
          fill: wished,
          label: wished ? t("catalog:cardMenu.unwish") : t("catalog:cardMenu.wish"),
          onPress: () => {
            const flip = (to: boolean) => WishlistApi[to ? "addToWishlist" : "removeFromWishlist"](id).then(() => queryClient.invalidateQueries({ queryKey: wishlistKeys.all }));
            undoable.run({ message: wished ? t("cart:toast.unwished") : t("catalog:cardMenu.wished"), apply: () => void flip(!wished), revert: () => void flip(wished), commit: () => undefined });
          },
        }]
      : []),
    ...(canAdd
      ? [{
          key: "add",
          icon: ShoppingCart,
          label: t("catalog:cardMenu.add"),
          onPress: () => {
            void actions.add(id).then((result) => {
              if (result === "added") undoable.run({ message: t("common:toast.addedToCart"), apply: () => undefined, revert: () => void actions.remove(id), commit: () => undefined });
              else Alert.alert(result === "owned" ? t("cart:toast.owned") : result === "stopped" ? t("cart:toast.stopped") : t("cart:toast.failed"));
            });
          },
        }]
      : []),
    { key: "share", icon: Share2, label: t("catalog:cardMenu.share"), onPress: () => void Share.share({ message: `${course.title ?? ""}\n${env.webUrl}/courses/${id}`.trim() }).catch(() => undefined) },
  ];

  // below the card when there is room for the menu, else above it
  const menuH = items.length * ITEM_H + 8;
  const below = rect.y + rect.h * (1 + (LIFT - 1) / 2) + GAP + menuH < height - EDGE;
  const top = below ? rect.y + rect.h * (1 + (LIFT - 1) / 2) + GAP : Math.max(EDGE, rect.y - rect.h * ((LIFT - 1) / 2) - GAP - menuH);
  const left = Math.min(Math.max(EDGE, rect.x + 8), width - MENU_W - EDGE);

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(120).reduceMotion(ReduceMotion.System)} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(14,12,40,0.55)" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common:confirm.close")} onPress={onClose} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        className={className}
        style={[{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, elevation: 16, shadowColor: colors.ink, shadowOpacity: 0.35, shadowRadius: 22, shadowOffset: { width: 0, height: 10 } }, lifted]}
      >
        {children}
      </Animated.View>
      <Animated.View
        entering={ZoomIn.duration(170).withInitialValues({ transform: [{ scale: 0.86 }] }).reduceMotion(ReduceMotion.System)}
        accessibilityRole="menu"
        className="overflow-hidden rounded-xl bg-surface py-1"
        style={{ position: "absolute", top, left, width: MENU_W, transformOrigin: below ? "top left" : "bottom left", elevation: 12, shadowColor: colors.ink, shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }}
      >
        {items.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="menuitem"
            onPress={() => {
              haptic.select();
              onClose();
              item.onPress();
            }}
            className="flex-row items-center gap-3 px-4 active:bg-soft"
            style={{ height: ITEM_H }}
          >
            <Icon icon={item.icon} size={20} color={item.key === "wish" && item.fill ? colors.bad : colors.fgMuted} />
            <RNText numberOfLines={1} className="flex-1 font-sans-semibold text-base text-fg">
              {item.label}
            </RNText>
          </Pressable>
        ))}
      </Animated.View>
    </Modal>
  );
}

/** The long-press hook of a card: measures it in the window and opens the peek there. */
export function usePeekTrigger() {
  const [rect, setRect] = useState<Rect | null>(null);
  return {
    rect,
    close: () => setRect(null),
    start: (view: { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null) => {
      view?.measureInWindow((x, y, w, h) => {
        haptic.tap();
        setRect({ x, y, w, h });
      });
    },
  };
}
