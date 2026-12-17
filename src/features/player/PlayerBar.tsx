import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, colors } from "@/shared/ui";
import type { JourneyLesson } from "./model";

/** The pinned bar's "Bài tiếp: …": the tactile primary with a label that truncates beside its chevron. */
function NextButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} className={`min-w-0 flex-1 ${disabled ? "opacity-50" : ""}`}>
      {({ pressed }) => (
        <View
          className="h-11 flex-row items-center gap-2 rounded-md bg-brand px-4"
          style={{ borderBottomWidth: pressed ? 1 : 4, borderBottomColor: colors.brandDepth, marginTop: pressed ? 3 : 0 }}
        >
          <Text numberOfLines={1} className="min-w-0 flex-1 font-sans-extrabold text-base text-on-brand">{label}</Text>
          <ChevronRight size={16} color={colors.white} />
        </View>
      )}
    </Pressable>
  );
}

/** The pinned bar under the lesson: the previous lesson, and the next one by name. */
export function PlayerBar({ prev, next, onOpen }: { prev?: JourneyLesson; next?: JourneyLesson; onOpen: (id: string) => void }) {
  const { t } = useTranslation("player");
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-row items-center gap-2.5 border-t border-line bg-surface px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("head.prev")}
        disabled={!prev}
        onPress={() => prev && onOpen(prev.id)}
        className={`size-11 items-center justify-center rounded-md border border-line bg-surface ${prev ? "active:bg-soft" : "opacity-50"}`}
      >
        <ChevronLeft size={20} color={colors.fg} />
      </Pressable>
      <NextButton label={next ? `${t("head.next")}: ${next.title}` : t("head.next")} disabled={!next} onPress={() => next && onOpen(next.id)} />
    </View>
  );
}
