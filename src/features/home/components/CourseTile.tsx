import { Award, Star } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import type { CourseResponse } from "@/shared/types";
import { colors, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { formatNumber, formatVnd } from "@/features/cart/format";

/**
 * A catalog course as cinx-web's CourseCard on a phone: picture on top with the discount and certificate marks,
 * category, title, instructor, rating and learners, price. Fits a shelf slide (`w-64`).
 */
export function CourseTile({ course, note, action, onPress, className = "w-64" }: { course: CourseResponse; note?: ReactNode; action?: ReactNode; onPress: () => void; className?: string }) {
  const { t } = useTranslation();
  const image = course.images?.[0]?.imageUrl;
  const sale = course.discountedPrice;
  const price = course.price ?? 0;
  const effective = sale ?? price;
  const original = sale != null && sale < price ? price : null;
  const hours = course.duration ? Math.max(1, Math.round(course.duration / 60)) : null;
  const instructor = course.instructor;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={course.title || t("card.untitled")} onPress={onPress} className={`overflow-hidden rounded-xl bg-surface ${className}`}>
      <View className="aspect-video bg-soft">
        {image ? <Image source={{ uri: image }} contentFit="cover" transition={150} className="size-full" /> : null}
        {course.discountRate ? (
          <View className="absolute left-2.5 top-2.5 h-6 justify-center rounded-lg bg-pop px-2">
            <RNText className="font-sans-extrabold text-xs text-on-pop">−{course.discountRate}%</RNText>
          </View>
        ) : null}
        {course.hasCertificate ? (
          <View className="absolute right-2.5 top-2.5 size-7 items-center justify-center rounded-lg bg-white/90">
            <Award size={16} color={colors.brand} />
          </View>
        ) : null}
      </View>
      <View className="flex-1 gap-1.5 px-3.5 pb-3.5 pt-3">
        {note}
        {course.category?.name ? (
          <Text numberOfLines={1} className="font-sans-bold text-xs text-brand">
            {course.category.name}
          </Text>
        ) : null}
        <Text numberOfLines={2} className="min-h-[2.7em] font-sans-extrabold text-[15.5px] leading-[1.35]">
          {course.title}
        </Text>
        {instructor?.name ? (
          <View className="flex-row items-center gap-2">
            {instructor.avatarUrl ? <Image source={{ uri: instructor.avatarUrl }} contentFit="cover" className="size-5 rounded-full" /> : null}
            <Text numberOfLines={1} className="shrink font-sans-semibold text-[13px] text-fg-muted">
              {instructor.name}
            </Text>
          </View>
        ) : null}
        <View className="flex-row flex-wrap items-center gap-x-2.5 gap-y-1">
          {typeof course.rating === "number" && course.rating > 0 ? (
            <View className="flex-row items-center gap-1">
              <Star size={14} color={colors.star} fill={colors.star} />
              <Text className="font-sans-extrabold text-[12.5px] text-warn-strong">
                {course.rating.toFixed(1)}
                {course.ratingCount ? <RNText className="font-sans-semibold text-fg-subtle"> ({formatNumber(course.ratingCount)})</RNText> : null}
              </Text>
            </View>
          ) : null}
          {course.enrollmentCount ? <Text className="font-sans-semibold text-[12.5px] text-fg-subtle">{t("card.learners", { n: formatNumber(course.enrollmentCount) })}</Text> : null}
          {hours ? <Text className="font-sans-semibold text-[12.5px] text-fg-subtle">{t("card.hours", { n: hours })}</Text> : null}
        </View>
        <View className="mt-auto flex-row flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-1.5">
          <Text className="font-sans-extrabold text-[17px]">{formatVnd(effective)}</Text>
          {original ? <Text className="font-sans-semibold text-[13px] text-fg-subtle line-through">{formatVnd(original)}</Text> : null}
          {action ? <View className="ml-auto self-center">{action}</View> : null}
        </View>
      </View>
    </Pressable>
  );
}
