import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { PlanApi, SubscriptionApi } from "@/shared/api/endpoints/plans-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type { CourseResponse, PublishedPlan } from "@/shared/types";
import { holdsPlan, planLocale } from "./plans-model";

export const planKeys = {
  list: (locale: string) => ["plans", "list", locale] as const,
  me: ["plans", "me"] as const,
  usage: ["plans", "usage"] as const,
};

/** The published plans of the market, in the app language. Public. */
export function usePlans(locale: string, enabled = true) {
  return useQuery({
    queryKey: planKeys.list(locale),
    queryFn: async () => (await PlanApi.list(locale)).data ?? [],
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** The caller's subscription; `null` is an answer (none). While a payment is confirmed it is polled every 3 s, until it holds the plan `until`. */
export function useMySubscription(enabled: boolean, polling: boolean, until?: string) {
  return useQuery({
    queryKey: planKeys.me,
    queryFn: async () => (await SubscriptionApi.me()).data ?? null,
    enabled,
    refetchInterval: (query) => (polling && query.state.data?.planCode !== until ? 3000 : false),
  });
}

/** This period's AI credits; optional, so a failure is not retried. */
export function useUsage(enabled: boolean) {
  return useQuery({
    queryKey: planKeys.usage,
    queryFn: () => AssistantApi.usage(),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
}

/**
 * Where a subscription checkout returns to. The server accepts only an internal web path: the web's app-return page
 * opens `cinx://plans`, which closes the browser sheet; the app then reads the subscription itself.
 */
const RETURN_PATH = "/payment/app-return?plan=1";

/** The subscription commands. One Idempotency-Key per intent: a retry of the same intent reuses it, a finished one is dropped. */
export function useSubscriptionCommands() {
  const client = useQueryClient();
  const keys = useRef(new Map<string, string>());
  const keyFor = (intent: string) => {
    let key = keys.current.get(intent);
    if (!key) {
      key = newIdempotencyKey();
      keys.current.set(intent, key);
    }
    return key;
  };
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: planKeys.me }), client.invalidateQueries({ queryKey: planKeys.usage })]);

  const checkout = useMutation({
    mutationFn: async (offerId: string) => (await SubscriptionApi.checkout(offerId, RETURN_PATH, keyFor(`checkout:${offerId}`))).data,
    onSuccess: (_data, offerId) => {
      keys.current.delete(`checkout:${offerId}`);
    },
  });
  const change = useMutation({
    mutationFn: async (offerId: string) => (await SubscriptionApi.change(offerId, keyFor(`change:${offerId}`))).data,
    onSuccess: async (_data, offerId) => {
      keys.current.delete(`change:${offerId}`);
      await refresh();
    },
  });
  const cancel = useMutation({
    mutationFn: async () => SubscriptionApi.cancel(keyFor("cancel")),
    onSuccess: async () => {
      keys.current.delete("cancel");
      await refresh();
    },
  });
  const resume = useMutation({
    mutationFn: async () => SubscriptionApi.resume(keyFor("resume")),
    onSuccess: async () => {
      keys.current.delete("resume");
      await refresh();
    },
  });

  return { checkout, change, cancel, resume, refresh, busy: checkout.isPending || change.isPending || cancel.isPending || resume.isPending };
}

const CATALOG_ACCESS = "learning.subscription-catalog.access";

/** The course is in the plan catalog: whether the viewer's own plan opens it, and the name of a plan that does. */
export interface CoursePlanAccess {
  held: boolean;
  planName: string;
}

const opensCatalog = (plan: PublishedPlan | undefined) => Boolean(plan?.features.some((f) => f.key === CATALOG_ACCESS && f.enabled));

/** Whether a course in the plan catalog (`isInSubscription`) is open to the viewer through their plan, and which plan opens it. Null for a course outside it. */
export function useCoursePlanAccess(course: CourseResponse | null): CoursePlanAccess | null {
  const { i18n } = useTranslation();
  const inCatalog = Boolean(course?.isInSubscription);
  const plans = usePlans(planLocale(i18n.language), inCatalog);
  const me = useMySubscription(inCatalog, false);
  if (!inCatalog || !plans.data) return null;
  const subscription = me.data;
  const mine = holdsPlan(subscription) ? plans.data.find((p) => p.code === subscription.planCode) : undefined;
  if (mine && opensCatalog(mine)) return { held: true, planName: mine.name };
  const offer = plans.data.find((p) => p.purchasable && opensCatalog(p));
  return offer ? { held: false, planName: offer.name } : null;
}
