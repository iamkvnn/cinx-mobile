import { useRouter } from "expo-router";
import { ArrowRight, Layers, RefreshCw, WifiOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { ReviewToday } from "@/shared/types/review";
import { Button, EmptyState, Screen, Skeleton } from "@/shared/ui";
import { ReviewSession } from "./ReviewSession";
import { useReviewToday } from "./review-data";

/** /review: today's spaced review, one missed quiz question at a time. Nothing here touches an official score. */
export function ReviewScreen() {
  const { t } = useTranslation("review");
  const queue = useReviewToday();
  if (queue.data) return <Visit queue={queue.data} />;
  return (
    <Screen largeTitle title={t("title")}>
      {queue.isPending ? (
        <View accessibilityState={{ busy: true }} className="gap-4">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-80 rounded-xl" />
        </View>
      ) : (
        <EmptyState
          lucide={WifiOff}
          title={t("loadFailed")}
          action={<Button variant="primary" icon={RefreshCw} label={t("retry")} onPress={() => void queue.refetch()} className="mt-2" />}
        />
      )}
    </Screen>
  );
}

/** The queue as first loaded: answering moves questions to later days, and the refetch that follows must not end or reshuffle this visit. */
function Visit({ queue }: { queue: ReviewToday }) {
  const { t } = useTranslation("review");
  const router = useRouter();
  const [taken] = useState(queue);
  const exit = () => (router.canGoBack() ? router.back() : router.replace("/learning"));
  if (taken.items.length === 0) {
    return (
      <Screen largeTitle title={t("title")}>
        <EmptyState
          lucide={Layers}
          title={t("v2.empty.title")}
          body={t("v2.empty.text")}
          action={<Button variant="tactile" label={t("v2.summary.back")} iconRight={ArrowRight} onPress={exit} className="mt-2" />}
        />
      </Screen>
    );
  }
  return <ReviewSession items={taken.items} dueTotal={taken.dueTotal} onExit={exit} />;
}
