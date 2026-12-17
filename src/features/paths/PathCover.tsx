import { Trophy } from "lucide-react-native";
import { View } from "react-native";
import { colors } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";

/** The mini cover of a path: up to three course posters fanned out, as cinx-web's PathCover. */
export function PathCover({ covers, variant = "path" }: { covers: (string | null)[]; variant?: "path" | "draft" | "completed" | "dropped" }) {
  const three = [0, 1, 2].map((i) => covers[i] ?? covers[0] ?? null);
  const rot = ["-6deg", "0deg", "6deg"];
  return (
    <View className="h-12 w-16 items-center justify-center" style={variant === "dropped" ? { opacity: 0.55 } : undefined}>
      {[2, 1, 0].map((i) => (
        <View
          key={i}
          className="absolute h-10 w-12 overflow-hidden rounded-lg border-2 border-surface bg-soft"
          style={{ transform: [{ translateX: (i - 1) * 7 }, { rotate: rot[i] }], zIndex: 3 - i }}
        >
          {variant === "draft" && i === 2 ? null : three[i] ? <Image source={{ uri: three[i]! }} contentFit="cover" className="size-full" /> : null}
        </View>
      ))}
      {variant === "completed" ? (
        <View className="absolute -bottom-1 -right-1 z-10 size-5 items-center justify-center rounded-full bg-pop">
          <Trophy size={11} color={colors.onPop} />
        </View>
      ) : null}
    </View>
  );
}
