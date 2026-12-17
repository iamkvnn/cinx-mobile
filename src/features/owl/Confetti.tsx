import { useEffect, useMemo } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { colors } from "@/shared/ui";

const COLOURS = [colors.brand, colors.pop, colors.star, "#ec4899", "#22d3ee", "#a3e635", "#6366f1", "#fb923c"];

type Piece = { id: number; colour: string; round: boolean; delay: number; duration: number; dx: number; dy: number; turn: number; left: number };

/** Deterministic spread, so a re-render never reshuffles the pieces. */
function pieces(count: number, mode: "fall" | "burst", height: number, width: number): Piece[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((-90 + (((i * 53) % 100) / 100 - 0.5) * 360) * Math.PI) / 180;
    const reach = 150 * (0.45 + (((i * 29) % 70) / 100));
    return {
      id: i,
      colour: COLOURS[i % COLOURS.length]!,
      round: i % 4 === 0,
      delay: mode === "fall" ? (((i * 7) % 12) / 20) * 1000 : 0,
      duration: mode === "fall" ? 2200 + ((i * 13) % 10) * 100 : 1000 + ((i * 17) % 7) * 100,
      dx: mode === "fall" ? (i % 2 ? 1 : -1) * (20 + ((i * 11) % 80)) : Math.cos(angle) * reach,
      dy: mode === "fall" ? height * 0.92 : Math.sin(angle) * reach + 120,
      turn: (i % 2 ? 1 : -1) * (240 + ((i * 47) % 400)),
      left: mode === "fall" ? ((i * 37) % 100) * (width / 100) : 0,
    };
  });
}

/**
 * Confetti over the screen: `fall` rains from the top edge, `burst` flies out of `origin` and drops. It never takes a
 * touch; mount it when the moment starts and unmount it when it has ended.
 */
export function Confetti({ count = 46, mode = "fall", origin }: { count?: number; mode?: "fall" | "burst"; origin?: { x: number; y: number } }) {
  const { width, height } = useWindowDimensions();
  const list = useMemo(() => pieces(count, mode, height, width), [count, mode, height, width]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
      {list.map((p) => (
        <Bit key={p.id} piece={p} mode={mode} origin={origin} />
      ))}
    </View>
  );
}

function Bit({ piece, mode, origin }: { piece: Piece; mode: "fall" | "burst"; origin?: { x: number; y: number } }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(piece.delay, withTiming(1, { duration: piece.duration, easing: mode === "fall" ? Easing.bezier(0.25, 0.6, 0.4, 1) : Easing.out(Easing.quad) })));
  }, [t, piece, mode]);
  const style = useAnimatedStyle(() => {
    const p = t.get();
    // a burst arcs up and falls back; a fall is a straight drop
    const y = mode === "burst" ? (piece.dy - 120) * p + 120 * p * p : piece.dy * p;
    return {
      opacity: interpolate(p, [0, 0.04, 0.6, 1], [0, 1, 1, 0]),
      transform: [{ translateX: piece.dx * p }, { translateY: y }, { rotate: `${piece.turn * p}deg` }],
    };
  });
  const base = mode === "fall" ? { left: piece.left, top: -24 } : { left: origin?.x ?? 0, top: origin?.y ?? 0 };
  return <Animated.View style={[{ position: "absolute", width: piece.round ? 10 : 9, height: piece.round ? 10 : 15, borderRadius: piece.round ? 5 : 2, backgroundColor: piece.colour }, base, style]} />;
}
