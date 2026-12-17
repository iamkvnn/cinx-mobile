import { useQuery } from "@tanstack/react-query";
import { ReviewApi } from "@/shared/api/endpoints/review-api";

export const REVIEW_TODAY_KEY = ["learning", "reviews", "today"] as const;

/** Leitner intervals in days, box 1 to 5. */
export const INTERVALS = [1, 3, 7, 14, 30] as const;

/** Today's queue; the Review tab reads it once per visit. */
export function useReviewToday() {
  return useQuery({
    queryKey: REVIEW_TODAY_KEY,
    queryFn: async ({ signal }) => (await ReviewApi.today({ signal })).data,
    staleTime: 60_000,
  });
}

/** Today's date in Vietnam, where review days are counted (ISO yyyy-mm-dd). */
export function vietnamToday(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3_600_000);
  return vn.toISOString().slice(0, 10);
}

export function daysUntil(isoDay: string, today = vietnamToday()) {
  return Math.round((Date.parse(isoDay) - Date.parse(today)) / 86_400_000);
}
