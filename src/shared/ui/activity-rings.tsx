import { useEffect } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { colors } from "./theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type Ring = { value: number; goal: number; tone: "brand" | "ok" | "warn"; label: string };

const TONE = { brand: colors.brand, ok: colors.ok, warn: colors.warn } as const;
const GAP = 3;

function RingArc({ ring, index, centre, radius, stroke }: { ring: Ring; index: number; centre: number; radius: number; stroke: number }) {
  const fill = ring.goal > 0 ? Math.max(0, Math.min(1, ring.value / ring.goal)) : 0;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(index * 140, withTiming(fill, { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [fill, index, progress]);
  const circumference = 2 * Math.PI * radius;
  const arc = useAnimatedProps(() => ({
    strokeDasharray: [progress.get() * circumference, circumference],
    // a zero-length dash with a round cap would still draw a dot
    strokeOpacity: progress.get() > 0.002 ? 1 : 0,
  }));
  const colour = TONE[ring.tone];
  return (
    <>
      <Circle cx={centre} cy={centre} r={radius} stroke={colour} strokeOpacity={0.18} strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={centre}
        cy={centre}
        r={radius}
        stroke={colour}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        rotation={-90}
        origin={`${centre}, ${centre}`}
        animatedProps={arc}
      />
    </>
  );
}

/** Concentric progress rings, the first ring outermost; each fills to value/goal when it appears (Apple Fitness). */
export function ActivityRings({ rings, size = 132, stroke = 13 }: { rings: Ring[]; size?: number; stroke?: number }) {
  const centre = size / 2;
  const label = rings.map((r) => `${r.label}: ${r.value}/${r.goal}`).join(", ");
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {rings.map((ring, i) => (
          <RingArc key={i} ring={ring} index={i} centre={centre} radius={Math.max(1, centre - stroke / 2 - i * (stroke + GAP))} stroke={stroke} />
        ))}
      </Svg>
    </View>
  );
}
