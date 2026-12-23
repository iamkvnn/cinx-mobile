import { selectUserId, useAuthStore } from "@/features/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import type { AssistantPlacement } from "@/shared/types";

export const assistantKeys = {
  all: ["assistant"] as const,
  capabilities: (placement: AssistantPlacement) => ["assistant", "capabilities", placement] as const,
  policy: ["assistant", "ai-policy"] as const,
  usage: ["assistant", "usage"] as const,
  sessions: ["assistant", "sessions"] as const,
  memories: ["assistant", "memories"] as const,
  pendingAction: (actionId: string) => ["assistant", "pending-action", actionId] as const,
};

/** What the panel offers on this page, and whether the learner accepted the AI policy. */
export function useAssistantCapabilities(placement: AssistantPlacement, enabled = true) {
  return useQuery({
    queryKey: assistantKeys.capabilities(placement),
    queryFn: ({ signal }) => AssistantApi.capabilities(placement, { signal }),
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useAssistantPolicy(enabled = true) {
  return useQuery({
    queryKey: assistantKeys.policy,
    queryFn: ({ signal }) => AssistantApi.policy({ signal }),
    staleTime: 5 * 60_000,
    enabled,
  });
}

/** Credits used this period; refreshed after every turn (useAssistantTurn invalidates it). */
export function useAssistantUsage(enabled = true) {
  return useQuery({
    queryKey: [...assistantKeys.usage, "learner"],
    queryFn: ({ signal }) => AssistantApi.usage({ signal }),
    staleTime: 60_000,
    retry: false,
    enabled,
  });
}

/** With a placement, only what that panel can continue; without one, every conversation. */
export function useAssistantSessions(enabled: boolean, placement?: AssistantPlacement, courseId?: string, scopeId?: string) {
  const userId = useAuthStore(selectUserId);
  return useQuery({
    queryKey: [...assistantKeys.sessions, userId, placement ?? "all", courseId ?? null, scopeId ?? null],
    queryFn: ({ signal }) => AssistantApi.sessions({ signal, placement, courseId, scopeId }),
    enabled,
  });
}

export function useAcceptAiPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (version: number) => AssistantApi.acceptPolicy(version),
    // capabilities carry `policyAccepted` too, so every placement refetches
    onSuccess: () => queryClient.invalidateQueries({ queryKey: assistantKeys.all }),
  });
}

/** The action as it stands now: a card replayed from history may have been decided already. */
export function usePendingActionStatus(actionId: string) {
  return useQuery({
    queryKey: assistantKeys.pendingAction(actionId),
    queryFn: ({ signal }) => AssistantApi.pendingAction(actionId, { signal }),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "EXECUTING" || status === "APPROVED" ? 2000 : status === "PENDING" ? 15000 : false;
    },
    select: (action) => action.status,
    staleTime: 2000,
    retry: false,
  });
}

/** The whole action as it stands now, for a card whose draft keeps changing after it was proposed (a path being built). */
export function usePendingAction(actionId: string, enabled = true) {
  return useQuery({
    queryKey: assistantKeys.pendingAction(actionId),
    queryFn: ({ signal }) => AssistantApi.pendingAction(actionId, { signal }),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "EXECUTING" || status === "APPROVED" ? 2000 : status === "PENDING" ? 15000 : false;
    },
    enabled,
    retry: false,
  });
}
