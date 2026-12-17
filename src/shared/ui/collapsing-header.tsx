import { createContext, useCallback, useContext } from "react";
import { Text as RNText, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { colors } from "./theme";

const FADE_IN = [24, 54] as const; // scroll offsets over which the bar's small title appears
const LINE_CLEAR = "rgba(228,228,240,0)";

/** How far the screen under a top bar has scrolled; `Screen` provides it when it has a `top` bar. */
export const TopEdgeContext = createContext<SharedValue<number> | null>(null);

/** For a screen with its own list (`Screen scroll={false}`): give `y` to `Screen edge`, `onScroll` to the list. */
export function useTopEdge() {
  const y = useSharedValue(0);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => y.set(e.nativeEvent.contentOffset.y), [y]);
  return { y, onScroll, scrollEventThrottle: 16 };
}

/** The top bar's bottom edge: clear at rest, a hairline once content scrolls under it (the iOS scroll edge). */
export function useTopEdgeStyle() {
  const y = useContext(TopEdgeContext);
  return useAnimatedStyle(() => ({ borderBottomColor: interpolateColor(y?.get() ?? 0, [4, 20], [LINE_CLEAR, colors.line]) }));
}

/**
 * The state of a large title that collapses into the bar: feed `onScroll` to the scroll view, put `LargeTitle` at
 * the top of its content, and give the bar `titleStyle` and `barStyle`.
 */
export function useCollapse(title: string) {
  const y = useSharedValue(0);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => y.set(e.nativeEvent.contentOffset.y), [y]);
  const titleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), FADE_IN, [0, 1], "clamp"),
    transform: [{ translateY: interpolate(y.get(), FADE_IN, [6, 0], "clamp") }],
  }));
  // the bar stays on the canvas, one piece with the status bar; only its edge appears
  const barStyle = useAnimatedStyle(() => ({
    backgroundColor: colors.canvas,
    borderBottomColor: interpolateColor(y.get(), [16, 48], [LINE_CLEAR, colors.line]),
  }));
  const largeStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [8, 44], [1, 0], "clamp") }));
  // stable identity, so a FlatList's ListHeaderComponent is not remounted on every render
  const LargeTitle = useCallback(
    () => (
      // a plain reanimated view: the NativeWind-wrapped one drops animated styles on a re-render
      <Animated.View style={largeStyle}>
        <RNText accessibilityRole="header" numberOfLines={2} className="pb-2 pt-1 font-sans-extrabold text-3xl tracking-tight text-fg">
          {title}
        </RNText>
      </Animated.View>
    ),
    [title, largeStyle],
  );
  return { onScroll, scrollEventThrottle: 16, titleStyle, barStyle, LargeTitle };
}
