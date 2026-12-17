import type { AssistantPlacement, TutorMode } from "@/shared/types";

export interface QuickAsk {
  key: string;
  /** The capability that answers it; the ask is hidden when the page does not offer it. */
  capability: string;
  /** A tutor mode the ask switches on; it stays on for the next messages until cleared. */
  mode?: TutorMode;
}

const LEARNER: QuickAsk[] = [
  { key: "today", capability: "learner.progress_coach" },
  { key: "findCourse", capability: "learner.course_search" },
  { key: "plan", capability: "learner.learning_path" },
];

const BY_PLACEMENT: Partial<Record<AssistantPlacement, QuickAsk[]>> = {
  lesson_player: [
    { key: "summary", capability: "learner.lesson_tutor" },
    { key: "explain", capability: "learner.lesson_tutor", mode: "EXPLAIN" },
    { key: "hint", capability: "learner.lesson_tutor", mode: "GIVE_HINT" },
    { key: "quiz", capability: "learner.lesson_tutor", mode: "CHECK_UNDERSTANDING" },
  ],
};

/** The asks a page offers before the capabilities say which of them it can answer. */
export function quickAsksFor(placement: AssistantPlacement): QuickAsk[] {
  return BY_PLACEMENT[placement] ?? LEARNER;
}

/** Which copy the panel speaks with: the lesson tutor or the learner assistant. */
export type PanelVariant = "tutor" | "drawer";

export function variantFor(placement: AssistantPlacement): PanelVariant {
  return placement === "lesson_player" || placement === "lab_player" ? "tutor" : "drawer";
}
