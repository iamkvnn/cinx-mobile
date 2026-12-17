import { Check, ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Switch, View } from "react-native";
import { colors, Icon, ListGroup, Sheet, Text, type LucideIcon } from "@/shared/ui";

/**
 * A row of an inset grouped settings list: icon tile, label (with an optional second line), then a value, a control or
 * a chevron. Like ListItem, but the value takes the room it needs and a second line fits a device or a hint.
 */
export function Row({ icon, label, sub, detail, trailing, onPress, chevron = Boolean(onPress), danger, disabled }: {
  icon?: LucideIcon;
  label: string;
  sub?: string;
  detail?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} accessibilityState={{ disabled: !!disabled }} onPress={onPress} disabled={!onPress || disabled} className="min-h-12 flex-row items-center gap-3 px-4 py-2 active:bg-soft">
      {icon ? (
        <View className={`size-8 items-center justify-center rounded-lg ${danger ? "bg-bad-subtle" : "bg-soft"}`}>
          <Icon icon={icon} size={17} color={danger ? colors.bad : colors.fgMuted} />
        </View>
      ) : null}
      <View className="flex-1 gap-0.5 py-1">
        <Text numberOfLines={1} className={`font-sans-semibold text-base ${danger ? "text-bad" : "text-fg"}`}>{label}</Text>
        {sub ? <Text numberOfLines={1} className="font-sans text-sm text-fg-muted">{sub}</Text> : null}
      </View>
      {detail ? <Text numberOfLines={1} className="max-w-[55%] shrink text-right font-sans text-base text-fg-subtle">{detail}</Text> : null}
      {trailing}
      {chevron ? <ChevronRight size={18} color={colors.fgSubtle} /> : null}
    </Pressable>
  );
}

/** A row with a switch at its right end; the switch is the only control, as in the system settings. */
export function SwitchRow({ icon, label, value, onChange, disabled }: { icon?: LucideIcon; label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <Row
      icon={icon}
      label={label}
      chevron={false}
      trailing={<Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.lineStrong }} thumbColor={colors.white} ios_backgroundColor={colors.lineStrong} />}
    />
  );
}

/** A group of rows on a white sheet: the hairlines start at the text, which has no icon tile here. */
export function SheetList({ children }: { children: ReactNode }) {
  return (
    <ListGroup plain inset={14} end={14}>
      {children}
    </ListGroup>
  );
}

/** A sheet with a checkmark list for a single choice; picking a row hands the value over and the caller closes. */
export function ChoiceSheet<T extends string | number>({ open, onClose, title, options, value, onPick }: {
  open: boolean;
  onClose: () => void;
  title: string;
  options: { value: T; label: string }[];
  value: T | null | undefined;
  onPick: (value: T) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <ScrollView>
        <SheetList>
          {options.map((o) => (
            <Row key={o.value} label={o.label} chevron={false} trailing={o.value === value ? <Check size={20} color={colors.brand} strokeWidth={2.5} /> : undefined} onPress={() => onPick(o.value)} />
          ))}
        </SheetList>
      </ScrollView>
    </Sheet>
  );
}
