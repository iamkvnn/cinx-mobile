import { useEffect, useRef, useState } from "react";
import { Image } from "@/shared/ui/styled";
import { OWL_RIV, OWL_STILL } from "./assets";
import { DEFAULT_OUTFIT, riveNumbers } from "./owl-skins";
import { RiveCanvas, type RiveHandle } from "./RiveCanvas";
import { useStill } from "./use-still";

/**
 * The onboarding owl (cinx-web HatchOwl). It starts inside the closed egg, hatches once `hatch` is true, then acts out
 * each line: happy, a thumbs-up, reading, trying on headphones. Fills its parent; a still when decorative motion is off.
 */
export function HatchOwl({ hatch, line, flying = false, shell = true }: { hatch: boolean; line: number | null; flying?: boolean; shell?: boolean }) {
  const still = useStill();
  const [rive, setRive] = useState<RiveHandle | null>(null);
  const hatched = useRef(false);

  useEffect(() => {
    rive?.setBoolean("egg", true);
  }, [rive]);

  useEffect(() => {
    if (!rive || !hatch || hatched.current) return;
    hatched.current = true;
    rive.trigger("hatch");
  }, [rive, hatch]);

  useEffect(() => {
    if (!rive || line === null) return;
    if (line === 0) {
      rive.setBoolean("reading", false);
      rive.setNumber("head", 0);
      rive.trigger("happy");
    } else if (line === 1) rive.trigger("praise");
    else if (line === 2) rive.setBoolean("reading", true);
    else {
      rive.setBoolean("reading", false);
      // the headphones as a taste of what a streak unlocks
      rive.setNumber("head", riveNumbers({ ...DEFAULT_OUTFIT, head: "headphones" }).head);
      rive.trigger("hop");
    }
  }, [rive, line]);

  useEffect(() => {
    if (rive && !shell) rive.setBoolean("egg", false);
  }, [rive, shell]);

  useEffect(() => {
    rive?.setBoolean("flying", flying);
  }, [rive, flying]);

  if (still) return <Image accessibilityElementsHidden importantForAccessibility="no" source={OWL_STILL} contentFit="contain" style={{ width: "100%", height: "100%" }} />;
  return <RiveCanvas source={OWL_RIV} artboard="Owl" machine="Owl" style={{ width: "100%", height: "100%" }} onReady={setRive} />;
}
