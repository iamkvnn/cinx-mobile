import type { LucideIcon } from "lucide-react-native";
import { Pressable } from "react-native";
import { Text } from "./text";
import { colors } from "./theme";

/** pill: the toggle in a wrapping row of choices; filter: a category or band to browse by; tool: a control strip beside a player. */
export type ChipVariant = "pill" | "filter" | "tool";

const LOOK: Record<ChipVariant, { box: string; on: string; off: string; label: string; textOn: string; textOff: string; iconOn: string; iconOff: string }> = {
  pill: {
    box: "h-10 flex-row items-center gap-1.5 rounded-full border px-4",
    on: "border-brand bg-brand",
    off: "border-line bg-surface active:bg-soft",
    label: "font-sans-bold text-sm",
    textOn: "text-on-brand",
    textOff: "text-fg",
    iconOn: colors.white,
    iconOff: colors.fgMuted,
  },
  filter: {
    box: "h-10 flex-row items-center gap-2 rounded-full border px-3.5",
    on: "border-brand bg-brand",
    off: "border-line-strong bg-surface active:bg-soft",
    label: "text-sm font-sans-semibold",
    textOn: "text-on-brand",
    textOff: "text-fg",
    iconOn: colors.white,
    iconOff: colors.brand,
  },
  tool: {
    box: "h-10 flex-row items-center gap-1.5 rounded-md px-3",
    on: "bg-brand-subtle",
    off: "bg-soft active:bg-line",
    label: "font-sans-bold text-sm",
    textOn: "text-brand",
    textOff: "text-fg-muted",
    iconOn: colors.brand,
    iconOff: colors.fgMuted,
  },
};

interface ChipProps {
  label: string;
  onPress: () => void;
  selected?: boolean;
  icon?: LucideIcon;
  disabled?: boolean;
  /** Trails the label (a topic's course count). */
  count?: number;
  variant?: ChipVariant;
  /** Read instead of the label when the label alone does not say what the chip does. */
  accessibilityLabel?: string;
}

/** A selectable pill (cinx-web Chip) with an optional leading icon; three looks for the three places it is used. */
export function Chip({ label, onPress, selected = false, icon: Glyph, disabled, count, variant = "pill", accessibilityLabel }: ChipProps) {
  const look = LOOK[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={variant === "tool" ? 4 : undefined}
      onPress={onPress}
      className={`${look.box} ${selected ? look.on : look.off} ${disabled ? "opacity-50" : ""}`}
    >
      {Glyph ? <Glyph size={16} color={selected ? look.iconOn : look.iconOff} /> : null}
      <Text className={`${look.label} ${selected ? look.textOn : look.textOff}`}>{label}</Text>
      {count != null ? <Text className={`font-sans-bold text-sm ${selected ? "text-on-brand opacity-80" : "text-fg-subtle"}`}>{count}</Text> : null}
    </Pressable>
  );
}
