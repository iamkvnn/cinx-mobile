import { Image as ImageIcon } from "lucide-react-native";
import { View } from "react-native";
import { Image } from "@/shared/ui/styled";
import { colors } from "@/shared/ui";

/** A course thumbnail; the box keeps its ratio while the picture loads, and shows an icon when there is none. */
export function CourseImage({ uri, className = "aspect-video w-full", rounded = "rounded-xl" }: { uri?: string | null; className?: string; rounded?: string }) {
  return (
    <View className={`overflow-hidden bg-soft ${rounded} ${className}`}>
      {uri ? (
        <Image source={{ uri }} className="size-full" contentFit="cover" transition={150} accessible={false} />
      ) : (
        <View className="flex-1 items-center justify-center">
          <ImageIcon size={22} color={colors.fgSubtle} />
        </View>
      )}
    </View>
  );
}
