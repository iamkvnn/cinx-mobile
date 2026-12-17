import type { LucideIcon } from "lucide-react-native";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, Text as RNText } from "react-native";
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { colors, haptic } from "@/shared/ui";
import { AnimatedView } from "@/shared/ui/styled";

export type MorphState = "idle" | "correct" | "wrong";

// the check is a soft rectangle; a right answer rounds it to a pill, a wrong one squares it
const RADIUS: Record<MorphState, number> = { idle: 12, correct: 999, wrong: 6 };
const SPRING = { damping: 14, stiffness: 180, mass: 0.8 };

/**
 * The review's check / next button. One element for the whole question, so its corner radius can morph with the
 * verdict (the web's `shape-morph`). Layout is in `style`, not classes, because react-native-css keeps stale ones.
 */
export function MorphButton({ label, state, onPress, disabled, loading, grow, icon: Left, iconRight: Right }: {
  label: string;
  state: MorphState;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** fills the row's free width (the check before an answer) */
  grow?: boolean;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
}) {
  const reduced = useReducedMotion();
  const radius = useSharedValue(RADIUS[state]);
  useEffect(() => {
    radius.set(reduced ? RADIUS[state] : withSpring(RADIUS[state], SPRING));
  }, [state, reduced, radius]);
  const shape = useAnimatedStyle(() => ({ borderRadius: radius.get() }));
  const off = Boolean(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: Boolean(loading) }}
      disabled={off}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ flexGrow: grow ? 1 : 0, opacity: off ? 0.5 : 1 }}
    >
      {({ pressed }) => (
        <AnimatedView
          className="h-13 flex-row items-center justify-center gap-2 bg-brand px-5"
          style={[{ borderBottomWidth: pressed ? 1 : 4, borderBottomColor: colors.brandDepth, marginTop: pressed ? 3 : 0 }, shape]}
        >
          {loading ? <ActivityIndicator color={colors.white} /> : Left ? <Left size={20} color={colors.white} /> : null}
          <RNText numberOfLines={1} className="font-sans-extrabold text-lg text-on-brand">
            {label}
          </RNText>
          {Right ? <Right size={20} color={colors.white} /> : null}
        </AnimatedView>
      )}
    </Pressable>
  );
}
