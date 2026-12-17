import { useId, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, Line, LinearGradient, Rect, Stop } from "react-native-svg";

/** One colour stop of a gradient: where it sits (0..1), its colour and an optional opacity. */
export type GradientStop = [offset: number, color: string, opacity?: number];

/**
 * A gradient that fills its parent (react-native-svg), standing in for the web's CSS gradients. Pass `to` as the end point.
 * It measures its box and draws in pixels: a "100%" Svg keeps the size of the first layout and falls short of a growing box.
 */
export function Gradient({ stops, from = [0, 0], to = [0, 1] }: { stops: GradientStop[]; from?: [number, number]; to?: [number, number] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
      }}
    >
      {size ? (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id={id} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}>
              {stops.map(([offset, color, opacity]) => (
                <Stop key={`${offset}${color}`} offset={offset} stopColor={color} stopOpacity={opacity ?? 1} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={size.width} height={size.height} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}

/** The dark ticket ground of the course page, the cart summary and the featured plan (web: INK gradient at 160deg). */
export const INK_STOPS: GradientStop[] = [
  [0, "#34306e"],
  [0.45, "#16143a"],
  [1, "#0e0c28"],
];

/** A card on the dark ink gradient, its children drawn above it. */
export function InkCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <View className={`overflow-hidden ${className}`}>
      <Gradient stops={INK_STOPS} from={[0.25, 0]} to={[0.75, 1]} />
      {children}
    </View>
  );
}

/** A dashed rule (the ticket's tear line); RN draws a dashed border only on all four sides, so this is an SVG line. */
export function Dashed({ color = "rgba(255,255,255,0.3)", className = "" }: { color?: string; className?: string }) {
  return (
    <View className={`h-0.5 ${className}`}>
      <Svg width="100%" height={2}>
        <Line x1="0" y1="1" x2="100%" y2="1" stroke={color} strokeWidth={2} strokeDasharray="6 5" />
      </Svg>
    </View>
  );
}
