import type { LucideIcon } from "lucide-react-native";
import { useRef, type ReactNode } from "react";
import { Pressable, Text as RNText, View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptic } from "./motion";
import { AnimatedView } from "./styled";
import { colors } from "./theme";

export type SwipeAction = { label: string; icon: LucideIcon; tone: "brand" | "danger" | "neutral"; onAction: () => void };

const ACTION_W = 76;
const FULL_EXTRA = 44; // pulled this far past the buttons, the first action fires on release
const DISARM = 20; // pulled back this much from the full-swipe point, it no longer will

const TONE = { brand: colors.brand, danger: colors.bad, neutral: colors.fgSubtle } as const;

type ActionsProps = {
  actions: SwipeAction[];
  side: "leading" | "trailing";
  translation: SharedValue<number>;
  armed: SharedValue<boolean>;
  onPress: (action: SwipeAction) => void;
};

/**
 * The buttons behind a row. The first action sits at the outer edge and, past the full-swipe point, stretches to
 * fill the whole revealed strip while the others fade. The wrapper keeps the buttons' resting width, which is what
 * the swipeable measures to know where to stop.
 */
function Actions({ actions, side, translation, armed, onPress }: ActionsProps) {
  const total = ACTION_W * actions.length;
  const full = total + FULL_EXTRA;
  const trailing = side === "trailing";
  const pulled = () => {
    "worklet";
    // trailing actions open at a negative translation, leading ones at a positive one
    return Math.max(0, trailing ? -translation.get() : translation.get());
  };

  useAnimatedReaction(
    () => {
      const p = pulled();
      return p > full ? true : p < full - DISARM ? false : null;
    },
    (state, prev) => {
      if (state === null || state === prev) return;
      armed.set(state);
      if (state) scheduleOnRN(haptic.tap);
    },
  );

  const strip = useAnimatedStyle(() => ({ width: Math.max(total, pulled()) }));
  const others = useAnimatedStyle(() => ({ opacity: interpolate(pulled(), [total + 8, full], [1, 0], "clamp") }));

  return (
    <View style={{ width: total }}>
      <AnimatedView
        style={[{ position: "absolute", top: 0, bottom: 0, flexDirection: trailing ? "row-reverse" : "row" }, trailing ? { right: 0 } : { left: 0 }, strip]}
      >
        {actions.map((action, i) => {
          const Icon = action.icon;
          const first = i === 0;
          const button = (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={() => onPress(action)}
              className="items-center justify-center gap-1 px-1"
              style={[{ backgroundColor: TONE[action.tone] }, first ? { flex: 1, minWidth: ACTION_W } : { width: ACTION_W }]}
            >
              <Icon size={20} color={colors.white} strokeWidth={2.2} />
              <RNText numberOfLines={1} className="font-sans-bold text-xs text-on-brand">
                {action.label}
              </RNText>
            </Pressable>
          );
          return first ? button : (
            <Animated.View key={action.label} style={[{ width: ACTION_W }, others]}>
              {button}
            </Animated.View>
          );
        })}
      </AnimatedView>
    </View>
  );
}

/**
 * A row that slides sideways to show actions (Mail's swipe actions): `trailing` appears on a left swipe, `leading`
 * on a right swipe. Pulling past the buttons and letting go fires the first action of that side. Put it round a
 * ListItem inside a ListGroup: the group's hairlines stay put and the row slides over its own surface.
 */
export function SwipeRow({ leading, trailing, children }: { leading?: SwipeAction[]; trailing?: SwipeAction[]; children: ReactNode }) {
  const ref = useRef<SwipeableMethods>(null);
  const armedLeading = useSharedValue(false);
  const armedTrailing = useSharedValue(false);

  const fire = (action: SwipeAction) => {
    haptic.tap();
    ref.current?.close();
    action.onAction();
  };

  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1}
      overshootLeft={Boolean(leading?.length)}
      overshootRight={Boolean(trailing?.length)}
      dragOffsetFromLeft={14}
      dragOffsetFromRight={-14}
      onSwipeableWillOpen={() => {
        // a release past the full-swipe point opens the panel too, so the armed flag tells the two apart
        const action = armedTrailing.get() ? trailing?.[0] : armedLeading.get() ? leading?.[0] : undefined;
        armedTrailing.set(false);
        armedLeading.set(false);
        if (action) fire(action);
      }}
      renderLeftActions={
        leading?.length ? (_progress, translation) => <Actions actions={leading} side="leading" translation={translation} armed={armedLeading} onPress={fire} /> : undefined
      }
      renderRightActions={
        trailing?.length ? (_progress, translation) => <Actions actions={trailing} side="trailing" translation={translation} armed={armedTrailing} onPress={fire} /> : undefined
      }
    >
      <View className="bg-surface">{children}</View>
    </ReanimatedSwipeable>
  );
}
