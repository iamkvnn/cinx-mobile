import { useRouter } from "expo-router";
import { Play } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { colors, Glass, haptic, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import type { ContinueInfo } from "../continue";

/** Height of the capsule; the tab layout adds it (and a gap) to the room the content keeps clear. */
export const ACCESSORY_H = 56;

/**
 * "Học tiếp" above the floating tab bar: the cover, the lesson in progress with a thin progress line, and a play
 * button; a tap resumes in the player. Sits on `Glass`, so it is real glass on iOS 26 and a solid surface elsewhere.
 */
export function ContinueAccessory({ info, bottom }: { info: ContinueInfo; bottom: number }) {
  const { t } = useTranslation("learnerHome");
  const router = useRouter();
  const { course, lesson, pct } = info;
  const next = course.next;
  return (
    <View
      pointerEvents="box-none"
      className="absolute left-4 right-4"
      style={[
        { bottom, height: ACCESSORY_H, borderRadius: 999 },
        // the glass casts its own shadow on iOS; elsewhere the solid capsule needs elevation (which needs a fill)
        Platform.OS === "ios" ? null : { backgroundColor: colors.surface, shadowColor: colors.fg, shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
      ]}
    >
      <Glass style={{ flex: 1, borderRadius: 999, overflow: "hidden", borderWidth: Platform.OS === "ios" ? 0 : 1, borderColor: colors.line }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("continue.aria", { lesson, course: course.title })}
          onPress={() => {
            haptic.tap();
            router.push(next ? { pathname: "/learn/[courseId]", params: { courseId: course.courseId, lessonId: next.lessonId } } : `/learn/${course.courseId}`);
          }}
          className="flex-1 flex-row items-center gap-3 p-1.5"
        >
          {course.thumbnailUrl ? (
            <Image source={{ uri: course.thumbnailUrl }} contentFit="cover" className="size-11 rounded-full bg-soft" />
          ) : (
            <View className="size-11 rounded-full bg-brand-subtle" />
          )}
          <View className="min-w-0 flex-1 gap-1.5">
            <Text numberOfLines={1} className="font-sans-bold text-sm leading-tight">
              {lesson}
            </Text>
            <View className="h-0.5 overflow-hidden rounded-full bg-line">
              <View className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </View>
          </View>
          <View className="size-11 items-center justify-center rounded-full bg-brand">
            <Play size={16} color={colors.white} fill={colors.white} />
          </View>
        </Pressable>
      </Glass>
    </View>
  );
}
