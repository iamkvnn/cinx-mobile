import { useReducedMotion } from "react-native-reanimated";
import { useEffectsOn } from "@/features/gamification/use-effects-on";

/** True when decorative motion is off (reduced motion, or effects off in the profile): owls and flames show a still. */
export function useStill() {
  const reduced = useReducedMotion();
  const effects = useEffectsOn();
  return reduced || !effects;
}
