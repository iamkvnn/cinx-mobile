/** The tier a day count shows: the milestones 3/7/30/100, the grey flame of a lost streak at 0. */
export function flameTier(days: number) {
  return days <= 0 ? 0 : days < 3 ? 1 : days < 7 ? 3 : days < 30 ? 7 : days < 100 ? 30 : 100;
}

// Metro needs the paths written out, so the stills are listed rather than built from the tier
const STILLS = {
  0: require("../../../assets/images/gamification/flame-0.png"),
  1: require("../../../assets/images/gamification/flame-1.png"),
  3: require("../../../assets/images/gamification/flame-3.png"),
  7: require("../../../assets/images/gamification/flame-7.png"),
  30: require("../../../assets/images/gamification/flame-30.png"),
  100: require("../../../assets/images/gamification/flame-100.png"),
} as const;

/** The flame still for a streak of `days` (cinx-web StreakFlame without Rive). */
export const flameStill = (days: number) => STILLS[flameTier(days)];
