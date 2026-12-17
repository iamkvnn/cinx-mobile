import type { HeatmapDay } from "@/shared/ui";

/** The screenshot build (`EXPO_PUBLIC_DEMO_DATA=1`) shows a few months of study behind this week; a real build never does. */
export const DEMO_DATA = process.env.EXPO_PUBLIC_DEMO_DATA === "1";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** About four months of daily study seconds ending yesterday; seeded, so every render and every launch looks the same. */
export function demoHistory(end = new Date(), days = 126): HeatmapDay[] {
  let seed = 11;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out: HeatmapDay[] = [];
  for (let i = days; i >= 1; i--) {
    const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i, 12);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const roll = next();
    const quiet = roll < (weekend ? 0.5 : 0.22) || (i > 40 && i < 52 && roll < 0.8);
    out.push({ date: iso(d), seconds: quiet ? 0 : Math.round((8 + next() * 70) * 60) });
  }
  return out;
}
