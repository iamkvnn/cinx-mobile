import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { CERTIFICATE_DONE, Confetti, DEFAULT_OUTFIT, OWL_RIV, OWL_SLOTS, riveNumbers, RiveCanvas, useMyOwlOutfit, type RiveHandle } from "@/features/owl";
import { haptic } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { useFinishedMoment } from "./store";

export const PERCH = 112;
const FLIGHT_MS = 900;
const DROP_MS = 300;
// the certificate file's own timing: the stamp lands at 0.85 s, the words follow at 1.1 s and the moment rests at 1.5 s
const STAMP_MS = 850;
const GROW_MS = 1100;
const REST_MS = 1500;
// longest wait for both canvases to draw before the moment plays anyway
const READY_CAP_MS = 2500;

/** The stage's size on a screen `width` wide: the certificate's width and height (artboard 260×140) and the stage's height. */
export function stageSize(width: number, withCertificate: boolean) {
  const cw = Math.min(width - 48, 320);
  const ch = withCertificate ? (cw * 140) / 260 : 84;
  return { cw, ch, height: PERCH - 26 + ch + 8 };
}

/**
 * The course-finished moment's layer (cinx-web FinishedStage): the owl that flies in and perches on the certificate's
 * corner with the scroll, the certificate canvas, and a burst when the stamp lands. It fills the screen, never takes a
 * touch, and drives `useFinishedMoment`'s phase. `top` is where the stage starts on the screen. With `still` it shows the
 * resting certificate and no owl.
 */
export function FinishedStage({ top, withCertificate, still }: { top: number; withCertificate: boolean; still: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const { cw, ch } = stageSize(W, withCertificate);
  const slotY = top + PERCH - 26;
  const setPhase = useFinishedMoment((s) => s.setPhase);
  const outfit = useMyOwlOutfit();
  const [owl, setOwl] = useState<RiveHandle | null>(null);
  const [capped, setCapped] = useState(false);
  const [burst, setBurst] = useState(false);
  const flight = useSharedValue(0);
  const drop = useSharedValue(0);
  const shown = useSharedValue(0);
  const paperOn = useSharedValue(0);

  const endX = (W + cw) / 2 - PERCH - 12;
  const endY = top;
  const owlStyle = useAnimatedStyle(() => {
    const at = [0, 1 / 3, 2 / 3, 1];
    const p = flight.get();
    return {
      opacity: shown.get(),
      transform: [
        { translateX: interpolate(p, at, [-PERCH - 20, W * 0.28, endX - 30, endX]) },
        { translateY: interpolate(p, at, [H * 0.5, top + 10, endY - 40, endY]) },
      ],
    };
  });
  // the certificate is the web's finished still: the Rive version's play trigger does not reach the native view on the New Architecture
  const paperStyle = useAnimatedStyle(() => ({ opacity: paperOn.get(), transform: [{ scale: interpolate(paperOn.get(), [0, 1], [0.92, 1]) }] }));
  const dropStyle = useAnimatedStyle(() => ({
    opacity: drop.get() > 0 && paperOn.get() === 0 ? 1 : 0,
    transform: [{ translateY: interpolate(drop.get(), [0, 1], [0, slotY + 56 - (endY + 86)]) }],
  }));

  // both canvases drawn (or the cap passed) starts the timeline once
  const ready = Boolean(owl);
  const started = ready || capped;
  useEffect(() => {
    if (still) return;
    const cap = setTimeout(() => setCapped(true), READY_CAP_MS);
    return () => clearTimeout(cap);
  }, [still]);

  const play = useEffectEvent(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const numbers = riveNumbers({ ...DEFAULT_OUTFIT, ...(outfit ?? {}), head: "grad-cap" });
    for (const slot of OWL_SLOTS) owl?.setNumber(slot, numbers[slot]);
    owl?.setBoolean("flying", true);
    owl?.setNumber("tilt", -0.3);
    setPhase("fly");
    shown.set(1);
    flight.set(withTiming(1, { duration: FLIGHT_MS, easing: Easing.bezier(0.35, 0.05, 0.35, 1) }));
    later(FLIGHT_MS, () => {
      owl?.setBoolean("flying", false);
      owl?.setNumber("tilt", 0);
      drop.set(withTiming(1, { duration: DROP_MS, easing: Easing.bezier(0.5, 0, 0.8, 0.6) }));
    });
    if (!withCertificate) {
      // no certificate on this course: the owl lands, celebrates, and the words come in
      later(FLIGHT_MS + 120, () => {
        owl?.trigger("celebrate");
        haptic.success();
        setBurst(true);
        setPhase("grow");
      });
      later(FLIGHT_MS + 700, () => setPhase("done"));
    } else {
      const at = FLIGHT_MS + DROP_MS;
      later(at, () => {
        paperOn.set(withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
        setPhase("paper");
      });
      later(at + STAMP_MS, () => {
        owl?.trigger("celebrate");
        haptic.success();
        setBurst(true);
      });
      later(at + GROW_MS, () => setPhase("grow"));
      later(at + REST_MS, () => setPhase("done"));
    }
    later(FLIGHT_MS + DROP_MS + 3200, () => setBurst(false));
    return () => timers.forEach(clearTimeout);
  });

  useEffect(() => {
    if (still) {
      setPhase("done");
      return;
    }
    if (started) return play();
  }, [started, still, setPhase]);

  const readyOwl = useCallback((rive: RiveHandle) => setOwl(rive), []);

  if (still) {
    return (
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: slotY, alignItems: "center" }}>
        {withCertificate ? <Image source={CERTIFICATE_DONE} contentFit="contain" style={{ width: cw, height: ch }} /> : null}
      </View>
    );
  }
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
      {withCertificate ? (
        <Animated.View style={[{ position: "absolute", left: (W - cw) / 2, top: slotY, width: cw, height: ch }, paperStyle]}>
          <Image source={CERTIFICATE_DONE} contentFit="contain" style={{ width: cw, height: ch }} />
        </Animated.View>
      ) : null}
      {withCertificate ? <Animated.View style={[{ position: "absolute", left: endX + 33, top: endY + 86, width: 46, height: 17, borderRadius: 9, backgroundColor: "#f59e0b" }, dropStyle]} /> : null}
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: PERCH, height: PERCH }, owlStyle]}>
        <RiveCanvas source={OWL_RIV} artboard="Owl" machine="Owl" style={{ width: PERCH, height: PERCH }} onReady={readyOwl} />
        {withCertificate ? <CarriedScroll flight={flight} /> : null}
      </Animated.View>
      {burst ? <Confetti mode="burst" count={26} origin={{ x: W / 2 + cw * 0.18, y: slotY + ch * 0.65 }} /> : null}
    </View>
  );
}

/** The gold scroll the owl carries until it lets go over the certificate's place. */
function CarriedScroll({ flight }: { flight: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: flight.get() >= 1 ? 0 : 1 }));
  return <Animated.View style={[{ position: "absolute", left: 33, top: 86, width: 46, height: 17, borderRadius: 9, backgroundColor: "#f59e0b" }, style]} />;
}
