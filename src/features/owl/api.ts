import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth";
import { OwlWardrobeApi } from "@/shared/api/endpoints/learning-api";
import type { OwlOutfit } from "@/shared/types";

/** The signed-in learner's owl wardrobe; the same cache key as cinx-web, off for visitors. */
export function useOwlWardrobe() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  return useQuery({
    queryKey: ["learning", "owl", "wardrobe"],
    queryFn: async () => (await OwlWardrobeApi.getMine()).data ?? null,
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** What this learner's owl wears; null until the wardrobe has loaded (the default look). */
export function useMyOwlOutfit(): OwlOutfit | null {
  return useOwlWardrobe().data?.equipped ?? null;
}
