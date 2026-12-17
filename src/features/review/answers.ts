import type { ReviewItem } from "@/shared/types/review";

export type MatchingAnswer = { optionId: string; matchText: string }[];
export type ReviewAnswerValue = string | string[] | MatchingAnswer;

function shuffle<T>(items: T[]) {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function defaultAnswer(item: ReviewItem): ReviewAnswerValue {
  if (item.questionType === "ORDERING") return shuffle(item.options.map((o) => o.id || o.optionText).filter(Boolean));
  if (item.questionType === "MULTI_CHOICE" || item.questionType === "MATCHING") return [];
  return "";
}

/** The answer in the format the review endpoint expects (the quiz session's). */
export function encodeAnswer(item: ReviewItem, answer: ReviewAnswerValue) {
  const type = item.questionType;
  if (type === "MATCHING" || type === "ORDERING" || type === "MULTI_CHOICE") return JSON.stringify(Array.isArray(answer) ? answer : []);
  return JSON.stringify([String(answer || "")]);
}

export function isAnswered(answer: ReviewAnswerValue) {
  return Array.isArray(answer) ? answer.length > 0 : answer.trim().length > 0;
}

export function parseList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.map((x) => (typeof x === "string" ? x : JSON.stringify(x))) : [];
  } catch {
    return [];
  }
}

export function parseMatches(raw: string | null | undefined): MatchingAnswer {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as MatchingAnswer) : [];
  } catch {
    return [];
  }
}
