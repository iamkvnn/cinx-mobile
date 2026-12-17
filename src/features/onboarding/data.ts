import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import type { OnboardProfileRequest } from "@/features/auth";
import { CategoryApi } from "@/shared/api/endpoints/course-api";
import { PolicyApi } from "@/shared/api/endpoints/policy-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type { LearningProfileAnswers } from "@/shared/types";

export type ProfileDraft = { name: string; phone: string; gender: "MALE" | "FEMALE" | null; bio: string };
export type DraftErrors = Partial<Record<"name" | "phone", true>>;

export const GOALS = ["CAREER_START", "SKILL_UP", "CERTIFICATE", "PERSONAL"] as const;
export const LEVELS = ["BEGINNER", "BASIC", "ADVANCED"] as const;
export const MINUTES = [15, 30, 45, 60, 90, 120] as const;
export const LANGUAGES = ["VI", "EN", "BOTH"] as const;

/** Loose phone check: digits with optional +, spaces, dots or dashes; 9–15 digits. Empty is allowed. */
export function validate(draft: ProfileDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.name.trim()) errors.name = true;
  const digits = draft.phone.replace(/[\s.-]/g, "");
  if (draft.phone.trim() && !/^\+?\d{9,15}$/.test(digits)) errors.phone = true;
  return errors;
}

export type Topic = { id: string; name: string; courseCount: number };

/** The categories a learner can pick: those with at least one published course, busiest first. Public. */
export function useOnboardingTopics() {
  return useQuery({
    queryKey: ["onboarding", "categories"],
    queryFn: async () => (await CategoryApi.getAllCategories()).data ?? [],
    select: (list): Topic[] =>
      list
        .filter((c) => c.id && c.name && (c.courseCount ?? 0) > 0)
        .map((c) => ({ id: c.id!, name: c.name!, courseCount: c.courseCount ?? 0 }))
        .sort((a, b) => b.courseCount - a.courseCount || a.name.localeCompare(b.name)),
    staleTime: 5 * 60_000,
  });
}

/** The published Terms and Privacy policies the learner agrees to; `required` is false when neither is published. */
export function useAgreement() {
  const list = useQuery({
    queryKey: ["policies"],
    queryFn: async () => (await PolicyApi.getPublishedPolicies()).data ?? [],
    staleTime: 5 * 60_000,
  });
  const published = (list.data ?? []).filter((p) => p.status === "PUBLISHED" && p.slug);
  const terms = published.find((p) => p.policyType === "TERMS");
  const privacy = published.find((p) => p.policyType === "PRIVACY");
  return {
    pending: list.isPending,
    terms,
    privacy,
    required: Boolean(terms || privacy),
    ids: [terms?.id, privacy?.id].filter((id): id is string => Boolean(id)),
  };
}

/** Empty answers mean the goal steps were skipped; the server records that, so the week page does not ask again. */
export function buildRequest(draft: ProfileDraft, topicIds: string[], policyIds: string[], answers: LearningProfileAnswers): OnboardProfileRequest {
  return {
    name: draft.name.trim(),
    gender: draft.gender ?? undefined,
    phoneNumber: draft.phone.trim() || undefined,
    bio: draft.bio.trim() || undefined,
    preferredCategoryIds: topicIds.length > 0 ? topicIds : undefined,
    acceptedPolicyIds: policyIds.length > 0 ? policyIds : undefined,
    learningProfile: {
      goal: answers.goal ?? undefined,
      level: answers.level ?? undefined,
      minutesPerDay: answers.minutesPerDay ?? undefined,
      contentLanguage: answers.contentLanguage ?? undefined,
    },
  };
}

/** One key per submitted body: a retry of the same body reuses it, a changed body gets a new one (else the server answers 409). */
export function useBodyKey() {
  const last = useRef<{ body: string; key: string } | null>(null);
  return (body: OnboardProfileRequest) => {
    const serial = JSON.stringify(body);
    if (!last.current || last.current.body !== serial) last.current = { body: serial, key: newIdempotencyKey() };
    return last.current.key;
  };
}
