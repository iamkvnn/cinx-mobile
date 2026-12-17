import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import type { UserSummaryResponse } from "@/shared/types";
import { Avatar, colors, Icon, Text, type LucideIcon } from "@/shared/ui";

/** A quiet text action under a post (vote, answers, report, delete). */
export function PostAction({ icon, label, onPress, active, danger, accessibilityLabel }: { icon: LucideIcon; label: string; onPress: () => void; active?: boolean; danger?: boolean; accessibilityLabel?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected: !!active }} onPress={onPress} hitSlop={4} className="h-9 flex-row items-center gap-1.5 rounded-md px-2 active:bg-soft">
      <Icon icon={icon} size={14} color={danger ? colors.bad : active ? colors.brand : colors.fgSubtle} />
      <Text className={`font-sans-bold text-xs ${danger ? "text-bad-strong" : active ? "text-brand" : "text-fg-subtle"}`}>{label}</Text>
    </Pressable>
  );
}

/** Who wrote a question or an answer: the face, the name, extra marks, and when. */
export function Byline({ user, fallback, when, small, children }: { user?: UserSummaryResponse | null; fallback: string; when: string; small?: boolean; children?: ReactNode }) {
  const name = user?.name || fallback;
  return (
    <View className="flex-row items-center gap-2">
      <Avatar name={name} size={small ? 24 : 28} />
      <Text numberOfLines={1} className="shrink font-sans-bold text-sm">
        {name}
      </Text>
      {children}
      <Text className="ml-auto font-sans-semibold text-xs text-fg-subtle">{when}</Text>
    </View>
  );
}
