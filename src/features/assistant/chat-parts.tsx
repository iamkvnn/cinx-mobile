import { Sparkles, type LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors, Text } from "@/shared/ui";

export function HeaderAction({ icon: L, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="size-10 items-center justify-center rounded-md active:bg-soft">
      <L size={18} color={colors.fgMuted} />
    </Pressable>
  );
}

/** The agent's mark: a sparkle on a violet disc (the web's owl is a Rive scene). */
export function AgentMark({ size }: { size: number }) {
  return (
    <View className="items-center justify-center rounded-full bg-ai-subtle" style={{ width: size, height: size }}>
      <Sparkles size={size * 0.5} color={colors.ai} />
    </View>
  );
}

/** How full the model's context window is: a ring and a percentage; tapping offers to compact or start afresh. */
export function ContextMeter({ pct, label, onPress }: { pct: number; label: string; onPress: () => void }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  const tone = pct >= 90 ? colors.bad : pct >= 70 ? colors.warn : colors.ai;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} className="h-8 flex-row items-center gap-1 px-1.5">
      <Svg width={16} height={16} viewBox="0 0 18 18" style={{ transform: [{ rotate: "-90deg" }] }}>
        <Circle cx="9" cy="9" r={r} fill="none" stroke={tone} strokeOpacity={0.2} strokeWidth={2.5} />
        <Circle cx="9" cy="9" r={r} fill="none" stroke={tone} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={`${(Math.min(100, pct) / 100) * c} ${c}`} />
      </Svg>
      <Text className="font-sans-semibold text-xs text-fg-subtle">{pct}%</Text>
    </Pressable>
  );
}
