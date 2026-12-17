import { create } from "zustand";

/**
 * The course-finished moment: `off` until the screen opens, `fly` while the owl brings the scroll, `paper` while the
 * certificate unrolls and is stamped, `grow` while the words come in, `done` at rest.
 */
export type FinishedPhase = "off" | "fly" | "paper" | "grow" | "done";

export const useFinishedMoment = create<{ phase: FinishedPhase; setPhase: (phase: FinishedPhase) => void }>()((set) => ({
  phase: "off",
  setPhase: (phase) => set({ phase }),
}));
