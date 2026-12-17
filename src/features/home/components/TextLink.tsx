import { ArrowRight } from "lucide-react-native";
import { Pressable } from "react-native";
import { colors, Text } from "@/shared/ui";

/** "Mở lịch tuần →": the cards' link row, brand bold with an arrow. */
export function TextLink({ label, onPress, className = "" }: { label: string; onPress: () => void; className?: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} className={`min-h-6 flex-row items-center gap-1 ${className}`}>
      <Text className="font-sans-bold text-sm text-brand">{label}</Text>
      <ArrowRight size={16} color={colors.brand} />
    </Pressable>
  );
}
