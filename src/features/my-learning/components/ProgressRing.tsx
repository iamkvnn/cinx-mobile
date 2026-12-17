import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors, RollingNumber, Text } from "@/shared/ui";

/** A progress ring with the value in the middle (course covers and the week card), after cinx-web's conic ring. */
export function ProgressRing({
  value,
  size = 64,
  color = colors.brand,
  track = colors.soft,
  hole = colors.surface,
  label,
  textClassName = "text-fg",
  accessibilityLabel,
}: {
  /** 0 to 100 */
  value: number;
  size?: number;
  color?: string;
  track?: string;
  hole?: string;
  /** centre text, "42%" by default */
  label?: string;
  textClassName?: string;
  accessibilityLabel?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const stroke = Math.max(4, Math.round(size / 11));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} className="items-center justify-center rounded-full" style={{ width: size, height: size, backgroundColor: hole }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {pct > 0 ? <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeDasharray={`${(c * pct) / 100} ${c}`} /> : null}
      </Svg>
      {label != null ? (
        <Text className={`font-sans-extrabold ${textClassName}`} style={{ fontSize: Math.max(11, size * 0.24), lineHeight: size * 0.3 }}>
          {label}
        </Text>
      ) : (
        <RollingNumber value={Math.round(pct)} format={(n) => `${n}%`} className={`font-sans-extrabold ${textClassName}`} style={{ fontSize: Math.max(11, size * 0.24), lineHeight: size * 0.3 }} />
      )}
    </View>
  );
}
