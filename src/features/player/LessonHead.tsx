import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text, colors } from "@/shared/ui";
import type { JourneyLesson } from "./model";

/** "CHƯƠNG c · BÀI b/n", the title, then type · minutes and the completion rule (cinx-web LessonHead). */
export function LessonHead({ lesson, chapterSize, rule }: { lesson: JourneyLesson; chapterSize: number; rule?: string | null }) {
  const { t } = useTranslation("player");
  const meta = [t(`head.type.${lesson.kind}`), lesson.minutes ? t("head.minutes", { m: lesson.minutes }) : null].filter(Boolean).join(" · ");
  return (
    <View>
      <Text className="font-sans-extrabold text-xs tracking-wider text-brand">{t("head.where", { c: lesson.chapter, b: lesson.index, n: chapterSize })}</Text>
      <Text className="mt-1.5 font-sans-extrabold text-3xl tracking-tight text-fg">{lesson.title}</Text>
      <View className="mt-2 flex-row flex-wrap items-center gap-x-3.5 gap-y-1.5">
        <Text className="font-sans-semibold text-sm text-fg-subtle">{meta}</Text>
        {rule ? (
          <View className="flex-row items-center gap-1.5">
            <Check size={14} color={colors.brand} strokeWidth={2.5} />
            <Text className="font-sans-semibold text-sm text-fg-muted">{rule}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
