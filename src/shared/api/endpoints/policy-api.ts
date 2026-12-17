// Copied from cinx-web by scripts/sync-shared.mjs. Edit it there, then run `pnpm sync:shared`.
import { apiClient } from "@/shared/api/client";
import type { ApiResponse, PolicySummaryResponse, PolicyDetailResponse } from "@/shared/types";

export const PolicyApi = {
  async getPublishedPolicies(): Promise<ApiResponse<PolicySummaryResponse[]>> {
    return apiClient.get("/api/v1/policies", { auth: false });
  },

  async getPublishedPolicyBySlug(slug: string): Promise<ApiResponse<PolicyDetailResponse>> {
    return apiClient.get(`/api/v1/policies/${slug}`, { auth: false });
  },
};
