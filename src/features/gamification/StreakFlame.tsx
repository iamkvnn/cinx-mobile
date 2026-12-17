import { useEffect, useState } from "react";
import { View } from "react-native";
import { FLAME_RIV, RIVE_SPLASH_MS, RiveCanvas, useStill, type RiveHandle } from "@/features/owl";
import { Image } from "@/shared/ui/styled";
import { flameStill } from "./flame";

/**
 * The streak flame with a face (cinx-web StreakFlame): its look follows `days`, and a new `flare` number plays the
 * bounce. The tier's still shows until the canvas has drawn, and always when decorative motion is off. Size it with a
 * 4:5 box (the artboard is 120×150 and the flame stands on its bottom edge).
 */
export function StreakFlame({ days, flare = 0, className = "h-12 w-10" }: { days: number; flare?: number; className?: string }) {
  const still = useStill();
  const [rive, setRive] = useState<RiveHandle | null>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    rive?.setNumber("days", days);
  }, [rive, days]);

  useEffect(() => {
    if (flare) rive?.trigger("flare");
  }, [rive, flare]);

  useEffect(() => {
    if (!rive) return;
    const id = setTimeout(() => setDrawn(true), RIVE_SPLASH_MS + 150);
    return () => clearTimeout(id);
  }, [rive]);

  return (
    <View accessibilityElementsHidden importantForAccessibility="no" pointerEvents="none" className={className}>
      <Image source={flameStill(days)} contentFit="contain" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: drawn && !still ? 0 : 1 }} />
      {still ? null : <RiveCanvas source={FLAME_RIV} artboard="Flame" machine="Flame" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} onReady={setRive} />}
    </View>
  );
}
