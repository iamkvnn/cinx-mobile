import * as Haptics from "expo-haptics";
import { useEffect, type ReactNode } from "react";
import { Pressable, type PressableProps } from "react-native";
import Animated, {
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

/** Light feedback for a primary action, a selection tick for a tab or chip; silent where unsupported. */
export const haptic = {
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined),
  select: () => void Haptics.selectionAsync().catch(() => undefined),
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
  error: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined),
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

/** A Pressable that sinks a little while held (the native card press), springing back on release. */
export function PressableScale({ children, scaleTo = 0.97, style, onPressIn, onPressOut, ...props }: PressableProps & { children: ReactNode; scaleTo?: number; className?: string }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...props}
      style={[animated, style as object]}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, SPRING));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, SPRING));
        onPressOut?.(e);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Content that rises in when it mounts; `index` staggers a list. Respects the system's reduce-motion setting. */
export function Appear({ children, index = 0, className }: { children: ReactNode; index?: number; className?: string }) {
  return (
    <Animated.View
      className={className}
      entering={FadeInDown.duration(320).delay(Math.min(index, 8) * 45).springify().damping(20).reduceMotion(ReduceMotion.System)}
    >
      {children}
    </Animated.View>
  );
}

/** The skeleton's slow breathing, as the web's `.skeleton` pulse. */
export function usePulse() {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get() }));
}
