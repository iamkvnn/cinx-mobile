import { useRouter } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useReviewToday } from "@/features/review/review-data";
import { Button, Text } from "@/shared/ui";

// about half a minute a question, rounded up
const minutesFor = (n: number) => Math.max(1, Math.ceil(n / 2));

/** "Ôn tập hôm nay": today's due questions as a small deck with its count, shown only when some are due (cinx-web ReviewCard). */
export function ReviewCard() {
  const { t } = useTranslation("review");
  const router = useRouter();
  const queue = useReviewToday();
  const due = queue.data ? Math.min(queue.data.dueTotal, queue.data.dailyCap) : 0;
  if (due === 0 || !queue.data) return null;
  const courses = new Set(queue.data.items.map((i) => i.courseId)).size;
  return (
    <View className="flex-row items-center gap-4 rounded-xl bg-surface p-4">
      <View className="h-16 w-14 items-center justify-center">
        <View className="absolute inset-0 translate-x-1.5 translate-y-1 rotate-6 rounded-md bg-brand-subtle" />
        <View className="absolute inset-0 translate-x-0.5 rotate-2 rounded-md bg-brand/30" />
        <View className="size-full items-center justify-center rounded-md bg-brand">
          <Text className="font-sans-extrabold text-2xl text-on-brand">{due}</Text>
        </View>
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-sans-bold text-base">{t("card.title", { count: due })}</Text>
        <Text className="font-sans text-sm text-fg-muted">
          {t("v2.card.minutes", { count: minutesFor(due) })}
          {courses ? ` · ${t("v2.card.courses", { count: courses })}` : ""}
        </Text>
      </View>
      <Button variant="tactile" size="sm" iconRight={ArrowRight} label={t("card.start")} onPress={() => router.push("/review")} />
    </View>
  );
}
