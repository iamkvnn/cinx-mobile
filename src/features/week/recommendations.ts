import { useQuery } from "@tanstack/react-query";
import { RecommendationApi } from "@/shared/api/endpoints/recommendation-api";
import type { CourseResponse, LearningGoal } from "@/shared/types";
import type { RecommendationReason, RecommendedCard } from "@/shared/types/course-recommendation";

export interface RecommendedCourse {
  course: CourseResponse;
  reasonCode: RecommendationReason;
  basedOnTitle?: string;
  goal?: LearningGoal;
  recommendationId: string;
}

export const RECOMMENDATIONS_KEY = ["recommendations", "me"] as const;

function toCourse(id: string, card: RecommendedCard): CourseResponse {
  return {
    id,
    title: card.title,
    category: card.categoryId ? { id: card.categoryId, name: card.categoryName ?? undefined } : undefined,
    instructor: card.instructorId ? { id: card.instructorId, name: card.instructorName ?? undefined } : undefined,
    images: card.imageUrls.map((imageUrl) => ({ imageUrl })),
    price: card.price ?? undefined,
    discountedPrice: card.discountedPrice ?? undefined,
    rating: card.rating ?? undefined,
    enrollmentCount: card.enrollmentCount ?? undefined,
    hasCertificate: card.hasCertificate,
    isInSubscription: card.isInSubscription,
    status: "PUBLISHED",
  };
}

/** The slate ordered by rank; each pick carries its own card, so no second call is needed. */
async function load(signal?: AbortSignal): Promise<RecommendedCourse[]> {
  const slate = await RecommendationApi.getMine(8, signal);
  return [...(slate.recommendations ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .flatMap((p) => (p.course ? [{ course: toCourse(p.courseId, p.course), reasonCode: p.reasonCode, basedOnTitle: p.basedOnTitle, goal: p.goal, recommendationId: p.recommendationId }] : []));
}

/** Each `/me` call stores a slate server-side, so it is read once and kept. */
export function useRecommendations() {
  return useQuery({
    queryKey: RECOMMENDATIONS_KEY,
    queryFn: ({ signal }) => load(signal),
    staleTime: 30 * 60_000,
    gcTime: 30 * 60_000,
    retry: false,
  });
}

/** Records the tap; recommendations are optional UI, so a failure is ignored. */
export function recordClick(item: RecommendedCourse) {
  void RecommendationApi.recordInteraction({ courseId: item.course.id!, interactionType: "CLICK", recommendationId: item.recommendationId }).catch(() => undefined);
}
