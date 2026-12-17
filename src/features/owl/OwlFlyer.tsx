import { useCallback, useEffect, useRef } from "react";
import { useWindowDimensions } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useMyOwlOutfit } from "./api";
import { OWL_RIV } from "./assets";
import { OWL_SLOTS, riveNumbers } from "./owl-skins";
import { RiveCanvas, type RiveHandle } from "./RiveCanvas";

const FLIGHT_MS = 3600;
const SIZE = 190;

/**
 * The celebrating owl (cinx-web OwlFlyer): it starts lower left, flies an arc across the upper half, flips mid-air and
 * leaves on the right. `onDone` fires when it has left. It never takes a touch.
 */
export function OwlFlyer({ onTakeOff, onDone }: { onTakeOff?: () => void; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const outfit = useMyOwlOutfit();
  const flight = useSharedValue(0);
  const shown = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const done = useRef(onDone);
  const takeOff = useRef(onTakeOff);
  useEffect(() => {
    done.current = onDone;
    takeOff.current = onTakeOff;
  });
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const ready = useCallback(
    (rive: RiveHandle) => {
      const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
      const numbers = riveNumbers(outfit);
      for (const slot of OWL_SLOTS) rive.setNumber(slot, numbers[slot]);
      rive.setBoolean("flying", true);
      rive.setBoolean("glide", false);
      rive.setNumber("tilt", 0);
      shown.set(1);
      const finish = () => {
        rive.setBoolean("flying", false);
        rive.setBoolean("glide", false);
        rive.setNumber("tilt", 0);
        shown.set(0);
        done.current();
      };
      later(300, () => {
        takeOff.current?.();
        rive.setNumber("tilt", -0.35);
        flight.set(withTiming(1, { duration: FLIGHT_MS, easing: Easing.bezier(0.35, 0.05, 0.45, 1) }, (finished) => {
          if (finished) scheduleOnRN(finish);
        }));
        later(1500, () => rive.trigger("celebrate"));
        later(2500, () => {
          rive.setBoolean("glide", true);
          rive.setNumber("tilt", 0.3);
        });
      });
    },
    [outfit, flight, shown],
  );

  const style = useAnimatedStyle(() => {
    const p = flight.get();
    const at = [0, 0.32, 0.5, 0.7, 1];
    return {
      opacity: shown.get(),
      transform: [
        { translateX: interpolate(p, at, [-20, W * 0.23, W * 0.42 - SIZE / 2, W * 0.63, W + 40]) },
        { translateY: interpolate(p, at, [Math.max(120, H - 300), H * 0.23, H * 0.15, H * 0.22, H * 0.38]) },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no" style={[{ position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE }, style]}>
      <RiveCanvas source={OWL_RIV} artboard="Owl" machine="Owl" style={{ width: SIZE, height: SIZE }} onReady={ready} />
    </Animated.View>
  );
}
