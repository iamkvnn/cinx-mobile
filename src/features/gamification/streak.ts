import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth";
import { StreakApi } from "@/shared/api/endpoints/learning-api";
import type { UserStreakResponse } from "@/shared/types";

/** The cache entry cinx-web's week and my-learning pages share. */
export const STREAK_KEY = ["learning", "streak"] as const;

/** The signed-in learner's streak; null while it cannot be read (the badge then stays out of the way). */
export function useStreak() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  return useQuery({
    queryKey: STREAK_KEY,
    queryFn: async () => (await StreakApi.getMyStreak()).data ?? null,
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export type Milestone = 7 | 30 | 100;

/** Milestone days the owl celebrates with a full card. */
export const STREAK_MILESTONES = [3, 7, 30, 100] as const;

export type PendingMoment = { kind: "milestone"; days: Milestone } | { kind: "lost"; days: number };

/** The moment the server's streak asks for; the highest milestone reached wins, and a milestone beats a loss. */
export function pendingMoment(streak: UserStreakResponse | null | undefined): PendingMoment | null {
  if (!streak) return null;
  const current = streak.currentStreak ?? 0;
  const days = ([100, 30, 7] as const).find((m) => current >= m);
  if (days && days > (streak.celebratedMilestone ?? 0)) return { kind: "milestone", days };
  if (streak.lostStreak) return { kind: "lost", days: streak.lostStreak };
  return null;
}
