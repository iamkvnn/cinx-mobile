import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { planRoots, rootKeys } from "@/shared/query/keys";
import type { AgentChange } from "@/shared/types";
import { assistantKeys } from "./queries";

// the queries that show each entity the agent can write
const QUERIES: Partial<Record<AgentChange["entity"], QueryKey[]>> = {
  learning_path: [rootKeys.learningPaths, ...planRoots],
  path_draft: [["assistant", "path-drafts"], ["assistant", "pending-action"], rootKeys.learningPaths],
  study_plan: planRoots,
  memory: [assistantKeys.memories],
};

/** What the agent wrote: refresh exactly the queries that show it. */
export function applyAgentChanges(queryClient: QueryClient, changes: AgentChange[]) {
  const keys = new Map(changes.flatMap((c) => QUERIES[c.entity] ?? []).map((key) => [JSON.stringify(key), key]));
  for (const queryKey of keys.values()) void queryClient.invalidateQueries({ queryKey });
}
