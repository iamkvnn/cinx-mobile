import type { OwlOutfit, OwlSkinSlot } from "@/shared/types";

/** The wardrobe's slots in the order the owl's Rive view model uses them (cinx-web owl-skins.ts). */
export const OWL_SLOTS = ["palette", "head", "face", "effect", "hold"] as const;
export type OwlSlotKey = (typeof OWL_SLOTS)[number];

export const SLOT_OF: Record<OwlSkinSlot, OwlSlotKey> = { PALETTE: "palette", HEAD: "head", FACE: "face", EFFECT: "effect", HOLD: "hold" };

export const DEFAULT_OUTFIT: OwlOutfit = { palette: null, head: null, face: null, effect: null, hold: null };

/** Skin code to the number the view model takes per slot; 0 is the default look. */
const RIVE_CODES: Record<OwlSlotKey, Record<string, number>> = {
  palette: { brown: 0, snow: 1, "tet-scarf": 2, gold: 3, cinnamon: 4, peach: 5 },
  head: { "grad-cap": 1, crown: 2, "non-la": 3, headphones: 4, "ear-pencil": 5, helmet: 6 },
  face: { "round-glasses": 1 },
  effect: { "sparkle-trail": 1 },
  hold: { book: 1, "star-lantern": 2 },
};

export function riveNumbers(outfit: OwlOutfit | null | undefined): Record<OwlSlotKey, number> {
  const o = outfit ?? DEFAULT_OUTFIT;
  return Object.fromEntries(OWL_SLOTS.map((slot) => [slot, RIVE_CODES[slot][o[slot] ?? ""] ?? 0])) as Record<OwlSlotKey, number>;
}
