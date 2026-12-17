import { useEffect } from "react";
import { create } from "zustand";

/** One-off owl reactions any screen can ask for; the corner owl plays `praise` and `cheer`. */
export type OwlCueKind = "praise" | "cheer";
/** What a praise or cheer answers; the bubble is worded by it. */
export type OwlCueContext = "answer" | "quiz";

type Cue = { id: number; kind: OwlCueKind; context: OwlCueContext };

const useCueStore = create<{ cue: Cue | null; emit: (kind: OwlCueKind, context: OwlCueContext) => void }>()((set) => ({
  cue: null,
  emit: (kind, context) => set({ cue: { id: Date.now(), kind, context } }),
}));

/** Ask the corner owl to react: a right answer praises, a wrong one cheers. */
export const emitOwlCue = (kind: OwlCueKind, context: OwlCueContext = "answer") => useCueStore.getState().emit(kind, context);

/** The latest cue; a new one has a new `id`. */
export function useOwlCue() {
  return useCueStore((s) => s.cue);
}

/** Runs `onCue` for each cue emitted while mounted. */
export function useOwlCues(onCue: (cue: Cue) => void) {
  useEffect(() => {
    let last = useCueStore.getState().cue?.id;
    return useCueStore.subscribe((s) => {
      if (s.cue && s.cue.id !== last) {
        last = s.cue.id;
        onCue(s.cue);
      }
    });
  }, [onCue]);
}
