import { t } from "i18next";
import { useEffect } from "react";
import { AppState, Pressable, Text as RNText, View } from "react-native";
import Animated, { Easing, FadeInDown, FadeOutDown, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { haptic } from "./motion";
import { colors } from "./theme";

type Item = { id: number; message: string; undoable: boolean; duration: number };

const useSnackbarStore = create<{ item: Item | null; offset: number }>(() => ({ item: null, offset: 0 }));

/** The tab layout tells the host how much room the floating tab bar takes at the bottom (0 when no tabs are showing). */
export function setSnackbarOffset(px: number) {
  useSnackbarStore.setState({ offset: px });
}

export type Undoable = {
  /** Shown in the snackbar, e.g. "Note deleted". */
  message: string;
  /** Changes the screen at once (optimistic UI). */
  apply: () => void;
  /** Puts the screen back as it was. */
  revert: () => void;
  /** The real request, sent when the time runs out without an Undo. Throwing reverts and shows an error. */
  commit: () => void | Promise<unknown>;
  /** Milliseconds the Undo stays on offer; 5000 by default. */
  duration?: number;
};

type Pending = { timer: ReturnType<typeof setTimeout>; undoable: Undoable };
let pending: Pending | null = null;
let nextId = 1;

function show(item: Omit<Item, "id">) {
  useSnackbarStore.setState({ item: { ...item, id: nextId++ } });
}

function hide() {
  useSnackbarStore.setState({ item: null });
}

async function commitNow(p: Pending) {
  try {
    await p.undoable.commit();
  } catch {
    p.undoable.revert();
    haptic.error();
    show({ message: t("error.title", { ns: "mApp" }), undoable: false, duration: 3500 });
    setTimeout(() => {
      const item = useSnackbarStore.getState().item;
      if (item && !item.undoable) hide();
    }, 3500);
  }
}

/** Sends the waiting request now, as when another undoable action starts or the app goes to the background. */
function flush() {
  if (!pending) return;
  const p = pending;
  pending = null;
  clearTimeout(p.timer);
  hide();
  void commitNow(p);
}

function run(undoable: Undoable) {
  flush();
  undoable.apply();
  const duration = undoable.duration ?? 5000;
  const timer = setTimeout(() => {
    if (!pending) return;
    const p = pending;
    pending = null;
    hide();
    void commitNow(p);
  }, duration);
  pending = { timer, undoable };
  haptic.tap();
  show({ message: undoable.message, undoable: true, duration });
}

function undo() {
  if (!pending) return;
  const p = pending;
  pending = null;
  clearTimeout(p.timer);
  hide();
  haptic.select();
  p.undoable.revert();
}

/** A plain message pill with no Undo ("Đã sao chép"); it hides itself after `duration` ms. */
export function notify(message: string, duration = 2200) {
  show({ message, undoable: false, duration });
  const id = nextId - 1;
  setTimeout(() => {
    if (useSnackbarStore.getState().item?.id === id) hide();
  }, duration);
}

/** `run` applies a change now and keeps it undoable for a few seconds; the request goes out only if nobody undoes it. */
export function useUndoable() {
  return { run };
}

/** Mount once, above the stack: the dark pill with the Undo action. */
export function SnackbarHost() {
  const item = useSnackbarStore((s) => s.item);
  const offset = useSnackbarStore((s) => s.offset);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") flush();
    });
    return () => sub.remove();
  }, []);

  const bottom = offset > 0 ? offset + 10 : insets.bottom + 16;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 14, right: 14, bottom }}>
      {item ? <Snack key={item.id} item={item} /> : null}
    </View>
  );
}

function Snack({ item }: { item: Item }) {
  const left = useSharedValue(1);
  useEffect(() => {
    if (item.undoable) left.set(withTiming(0, { duration: item.duration, easing: Easing.linear }));
  }, [item, left]);
  const bar = useAnimatedStyle(() => ({ width: `${left.get() * 100}%` }));
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
      exiting={FadeOutDown.duration(160).reduceMotion(ReduceMotion.System)}
      className="overflow-hidden rounded-lg"
      style={{ backgroundColor: colors.ink, elevation: 8, shadowColor: colors.fg, shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 5 } }}
    >
      <View className="min-h-12 flex-row items-center gap-3 pl-4 pr-2">
        <RNText numberOfLines={2} className="my-3 flex-1 font-sans-semibold text-sm text-on-brand">
          {item.message}
        </RNText>
        {item.undoable ? (
          <Pressable accessibilityRole="button" onPress={undo} hitSlop={6} className="h-10 justify-center rounded-md px-3 active:opacity-70">
            <RNText className="font-sans-extrabold text-sm uppercase tracking-wide" style={{ color: colors.brandSubtle }}>
              {t("ux.undo")}
            </RNText>
          </Pressable>
        ) : null}
      </View>
      {item.undoable ? <Animated.View style={[{ height: 2, backgroundColor: "rgba(255,255,255,0.35)" }, bar]} /> : null}
    </Animated.View>
  );
}
