import { Check } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { colors, Icon, Text, type LucideIcon } from "@/shared/ui";

/** A labelled text input as the learner pages' Field: rounded, a line ring, red with its message on error. */
export function TextField({ label, error, multiline, large, required, className = "", ...props }: TextInputProps & { label?: string; error?: string; large?: boolean; required?: boolean; className?: string }) {
  return (
    <View className="gap-1.5">
      {label ? (
        <Text className="font-sans-semibold text-sm">
          {label}
          {required ? <Text className="text-sm text-bad"> *</Text> : null}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={colors.fgSubtle}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        className={`rounded-lg border bg-surface px-4 font-sans text-base text-fg ${multiline ? "min-h-24 py-3" : large ? "h-14 font-sans-semibold text-xl" : "h-12"} ${error ? "border-bad" : "border-line-strong"} ${className}`}
        {...props}
      />
      {error ? <Text className="text-sm font-sans-semibold text-bad-strong">{error}</Text> : null}
    </View>
  );
}

/** A full-width choice: an icon tile (or a big number), a title, one line of description and a check once picked. */
export function OptionTile({ label, description, icon, selected, onPress, big }: { label: string; description?: string; icon?: LucideIcon; selected?: boolean; onPress: () => void; big?: string }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      className={`rounded-xl p-4 ${big ? "gap-1" : "flex-row items-center gap-4"} ${selected ? "border-2 border-brand bg-brand-subtle" : "border border-line bg-surface active:bg-soft"}`}
    >
      {icon ? (
        <View className={`size-12 items-center justify-center rounded-lg ${selected ? "bg-brand" : "bg-brand-subtle"}`}>
          <Icon icon={icon} size={24} color={selected ? colors.white : colors.brand} />
        </View>
      ) : null}
      {big ? <Text className="font-sans-bold text-4xl">{big}</Text> : null}
      <View className="flex-1 gap-0.5 pr-6">
        <Text className="font-sans-semibold">{label}</Text>
        {description ? <Text className="font-sans text-sm text-fg-muted">{description}</Text> : null}
      </View>
      {selected ? (
        <View className="absolute right-3 top-3 size-6 items-center justify-center rounded-full bg-brand">
          <Check size={14} color={colors.white} strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** A labelled group of fields or choices. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      {title ? <Text className="font-sans-bold text-sm">{title}</Text> : null}
      {children}
    </View>
  );
}
