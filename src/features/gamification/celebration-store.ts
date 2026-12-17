import { create } from "zustand";

/** One owl moment: a finished lesson, a streak milestone or a lost streak. */
export type Celebration = {
  id: number;
  kind: "lesson" | "milestone" | "lost";
  streak: number | null;
  /** The lesson raised the current streak (the first of the day). */
  extended: boolean;
  /** The lesson relit a lost streak. */
  relit: boolean;
  /** Code of the owl item this lesson opened, if any. */
  unlocked: string | null;
};

type State = {
  current: Celebration | null;
  /** The course-finished screen is up: a lesson celebration is dropped and the others wait. */
  hold: boolean;
  setHold: (hold: boolean) => void;
  celebrate: (celebration: Omit<Celebration, "id">) => void;
  done: (id: number) => void;
};

/** One celebration at a time; a newer one replaces a running one. */
export const useCelebration = create<State>()((set) => ({
  current: null,
  hold: false,
  setHold: (hold) => set({ hold }),
  celebrate: (celebration) => set({ current: { ...celebration, id: Date.now() } }),
  done: (id) => set((state) => (state.current?.id === id ? { current: null } : state)),
}));
