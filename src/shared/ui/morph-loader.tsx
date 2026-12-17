import { useEffect, useMemo } from "react";
import Svg, { Path } from "react-native-svg";
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { colors } from "./theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const SAMPLES = 40;
// [lobes, depth]: each shape is a circle pushed in and out `lobes` times; the loop walks through them
const SHAPES: [number, number][] = [
  [8, 0.08],
  [5, 0.15],
  [3, 0.2],
  [6, 0.11],
  [4, 0.16],
  [7, 0.09],
];
const HOLD = 520; // ms a shape takes to give way to the next

function outline([lobes, depth]: [number, number]) {
  return Array.from({ length: SAMPLES }, (_, i) => {
    const a = (i / SAMPLES) * Math.PI * 2;
    return 0.8 * (1 + depth * Math.cos(lobes * a));
  });
}

/**
 * Material 3 Expressive's loading indicator: one soft shape that keeps turning while it morphs into the next
 * (cookie, soft triangle, squircle…). The outline is the same 40 points in every shape, interpolated per frame.
 */
export function MorphLoader({ size = 40, color = colors.brand }: { size?: number; color?: string }) {
  const radii = useMemo(() => SHAPES.map(outline), []);
  const phase = useSharedValue(0);
  const turn = useSharedValue(0);
  useEffect(() => {
    phase.set(withRepeat(withTiming(SHAPES.length, { duration: SHAPES.length * HOLD, easing: Easing.linear }), -1));
    turn.set(withRepeat(withTiming(360, { duration: 3600, easing: Easing.linear }), -1));
    return () => {
      cancelAnimation(phase);
      cancelAnimation(turn);
    };
  }, [phase, turn]);

  const animatedProps = useAnimatedProps(() => {
    const p = phase.get();
    const i = Math.floor(p) % radii.length;
    const f = p - Math.floor(p);
    // hold each shape a moment, then ease into the next
    const k = f < 0.3 ? 0 : (1 - Math.cos(((f - 0.3) / 0.7) * Math.PI)) / 2;
    const from = radii[i];
    const to = radii[(i + 1) % radii.length];
    let d = "";
    for (let n = 0; n < SAMPLES; n++) {
      const a = (n / SAMPLES) * Math.PI * 2;
      const r = from[n] + (to[n] - from[n]) * k;
      d += `${n === 0 ? "M" : "L"}${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`;
    }
    return { d: `${d}Z` };
  });
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  return (
    <Animated.View accessible accessibilityRole="progressbar" style={[{ width: size, height: size }, spin]}>
      <Svg width={size} height={size} viewBox="-1 -1 2 2">
        <AnimatedPath animatedProps={animatedProps} fill={color} />
      </Svg>
    </Animated.View>
  );
}
