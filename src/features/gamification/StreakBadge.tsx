import { Pressable, View } from "react-native";
import { Text } from "@/shared/ui";
import { StreakFlame } from "./StreakFlame";
import { useStreak } from "./streak";

/**
 * The flame chip with the current streak, grey at zero (the profile card's streak pill). Renders nothing until the
 * streak is read, so a failed request never shows a wrong number. Pass `onPress` to make it a button.
 */
export function StreakBadge({ onPress }: { onPress?: () => void }) {
  const { data } = useStreak();
  if (!data) return null;
  const days = data.currentStreak ?? 0;
  const body = (
    <View className={`h-6 flex-row items-center gap-0.5 rounded-full border border-line pl-1.5 pr-2 ${days > 0 ? "bg-surface" : "bg-soft"}`}>
      <StreakFlame days={days} className="h-5 w-4" />
      <Text className={`font-sans-extrabold text-xs ${days > 0 ? "text-warn-strong" : "text-fg-subtle"}`}>{days}</Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress}>
      {body}
    </Pressable>
  );
}
