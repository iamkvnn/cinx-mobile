import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { OwlWardrobeApi, StreakApi } from "@/shared/api/endpoints/learning-api";
import type { UserStreakResponse } from "@/shared/types";
import { useCelebration } from "./celebration-store";
import { STREAK_KEY, STREAK_MILESTONES } from "./streak";

// a season item granted by this completion carries a fresh unlockedAt (UTC, no zone)
const FRESH_GRANT_MS = 10 * 60_000;

/**
 * Call it when a lesson turns complete: refreshes the streak and the owl wardrobe, then queues the celebration card.
 * A milestone card shows when the best streak crossed 3/7/30/100; the item the lesson opened rides along.
 */
export function useLessonCelebration() {
  const queryClient = useQueryClient();
  const celebrate = useCelebration((s) => s.celebrate);
  return useCallback(async () => {
    const before = queryClient.getQueryData<UserStreakResponse | null>(STREAK_KEY);
    const [streak, wardrobe] = await Promise.all([
      StreakApi.getMyStreak().then((r) => r.data ?? null).catch(() => null),
      OwlWardrobeApi.getMine().then((r) => r.data ?? null).catch(() => null),
    ]);
    if (streak) queryClient.setQueryData(STREAK_KEY, streak);
    const oldBest = before?.highestStreak ?? (streak?.highestStreak ?? 0) - 1;
    const newBest = streak?.highestStreak ?? 0;
    const crossed = STREAK_MILESTONES.some((m) => oldBest < m && newBest >= m);
    const unlocked =
      wardrobe?.items.find(
        (i) =>
          i.unlocked &&
          ((i.unlockRule === "STREAK" && (i.streakDays ?? 0) > oldBest && (i.streakDays ?? 0) <= newBest) ||
            (i.unlockRule === "SEASON" && !!i.unlockedAt && Date.now() - Date.parse(`${i.unlockedAt}Z`) < FRESH_GRANT_MS)),
      ) ?? null;
    const extended = before?.currentStreak != null && (streak?.currentStreak ?? 0) > before.currentStreak;
    const relit = before?.currentStreak === 0 && (before.highestStreak ?? 0) > 0 && (streak?.currentStreak ?? 0) >= 1;
    celebrate({ kind: crossed ? "milestone" : "lesson", streak: streak?.currentStreak ?? null, extended, relit, unlocked: unlocked?.code ?? null });
  }, [queryClient, celebrate]);
}
