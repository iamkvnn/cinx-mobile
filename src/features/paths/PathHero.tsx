import type { ReactNode } from "react";
import { Trophy, type LucideIcon } from "lucide-react-native";
import { Pressable, Text as RNText, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { colors } from "@/shared/ui";

const HERO_HEIGHT = 400;

/** The road scene of cinx-web's path page, drawn as a still: dusk sky, a low sun and a road bending to the horizon. */
function Road() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 400" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute" }}>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.ink} />
          <Stop offset="0.55" stopColor="#2a1d6e" />
          <Stop offset="1" stopColor="#4a2a86" />
        </LinearGradient>
        <LinearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fde68a" />
          <Stop offset="1" stopColor="#f0a6c8" />
        </LinearGradient>
        <LinearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2b2170" />
          <Stop offset="1" stopColor="#15123a" />
        </LinearGradient>
      </Defs>
      <Rect width="390" height="400" fill="url(#sky)" />
      <Circle cx="276" cy="205" r="104" fill="url(#sun)" opacity={0.92} />
      <Path d="M0 276 L70 236 L128 262 L196 222 L262 258 L330 232 L390 262 L390 400 L0 400 Z" fill="#241a63" />
      <Path d="M0 318 L390 296 L390 400 L0 400 Z" fill="url(#ground)" />
      <Path d="M-20 392 C120 360 60 330 210 318 C330 308 250 290 280 280" stroke="#3b2f9a" strokeWidth={70} strokeLinecap="round" fill="none" />
      <Path d="M-20 392 C120 360 60 330 210 318 C330 308 250 290 280 280" stroke="#d9d4ff" strokeWidth={3} strokeDasharray="14 18" strokeLinecap="round" fill="none" />
      {[
        [30, 250],
        [70, 300],
        [330, 340],
        [360, 290],
        [210, 360],
      ].map(([x, y]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={2.5} fill="#d9f99d" opacity={0.8} />
      ))}
    </Svg>
  );
}

/** The scene with its text on top: an eyebrow, the title (its tail in the accent colour), a goal, actions and the finish flag. */
export function PathHero({
  eyebrow,
  icon: Eyebrow,
  amber,
  title,
  goal,
  actions,
  finishLabel,
  children,
}: {
  eyebrow: string;
  icon: LucideIcon;
  amber?: boolean;
  title: [string, string];
  goal?: string;
  actions?: ReactNode;
  finishLabel?: string;
  children?: ReactNode;
}) {
  const tint = amber ? "#fde68a" : "#d9f99d";
  return (
    <View className="overflow-hidden bg-ink" style={{ height: HERO_HEIGHT }}>
      <Road />
      <View className="flex-row items-start gap-3 px-4 pt-6">
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-2">
            <Eyebrow size={14} color={tint} />
            <RNText numberOfLines={1} className="flex-1 font-sans-extrabold text-xs tracking-widest" style={{ color: tint }}>
              {eyebrow}
            </RNText>
          </View>
          <RNText className="mt-2.5 font-sans-extrabold text-2xl leading-8 tracking-tight text-white">
            {title[0]} {title[1] ? <RNText className="text-pop">{title[1]}</RNText> : null}
          </RNText>
          {goal ? (
            <RNText numberOfLines={2} className="mt-1.5 font-sans-semibold text-sm leading-5 text-white/70">
              {goal}
            </RNText>
          ) : null}
        </View>
        {actions ? <View className="flex-row gap-2">{actions}</View> : null}
      </View>
      {finishLabel ? (
        <View className="absolute right-4 flex-row items-center gap-2" style={{ top: 168 }}>
          <View className="size-11 items-center justify-center rounded-xl" style={{ backgroundColor: "#fde68a" }}>
            <Trophy size={22} color="#92400e" />
          </View>
        </View>
      ) : null}
      {finishLabel ? (
        <View className="absolute right-4 rounded-full px-3 py-1" style={{ top: 222, backgroundColor: "rgba(11,10,36,0.6)" }}>
          <RNText className="font-sans-extrabold text-xs text-white">{finishLabel}</RNText>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A glass button on the scene (edit, more, share). */
export function GlassButton({ icon: L, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <GlassPressable label={label} onPress={onPress}>
      <L size={18} color={colors.white} />
    </GlassPressable>
  );
}

function GlassPressable({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      className="size-10 items-center justify-center rounded-xl border"
      style={{ backgroundColor: "rgba(11,10,36,0.55)", borderColor: "rgba(255,255,255,0.18)" }}
    >
      {children}
    </Pressable>
  );
}
