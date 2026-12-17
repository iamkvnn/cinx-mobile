import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { colors } from "@/shared/ui";

/** The dark band of "Học tập của tôi": ink with a brand-violet glow at the top left (cinx-web's radial gradient). */
export function Band({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <View className={`overflow-hidden rounded-xl bg-ink ${className}`}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} pointerEvents="none">
        <Defs>
          <RadialGradient id="band-glow" cx="0" cy="0" rx="1.2" ry="1.4" fx="0" fy="0">
            <Stop offset="0" stopColor={colors.brand} stopOpacity={1} />
            <Stop offset="0.65" stopColor={colors.ink} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#band-glow)" />
      </Svg>
      {children}
    </View>
  );
}
