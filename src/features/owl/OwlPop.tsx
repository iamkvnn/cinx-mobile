import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/shared/ui";
import { AnimatedView, Image } from "@/shared/ui/styled";
import { OWL_RIV, OWL_STILL } from "./assets";
import { useMyOwlOutfit } from "./api";
import { useOwlCues, type OwlCueKind } from "./owl-bus";
import { OWL_SLOTS, riveNumbers } from "./owl-skins";
import { RiveCanvas, type RiveHandle } from "./RiveCanvas";
import { useStill } from "./use-still";

const SHOW_MS = 2600;
const SIZE = 104;

type Pop = { id: number; kind: OwlCueKind; context: "answer" | "quiz" };

/**
 * The corner owl: a right answer gets praise and a wrong one a cheer, from lower left with a bubble, for about 2.6 s; a
 * touch sends it away. Mount once in the signed-in layout. With decorative motion off the owl is a still and only fades.
 */
export function OwlPop() {
  const { t } = useTranslation("common");
  const insets = useSafeAreaInsets();
  const still = useStill();
  const outfit = useMyOwlOutfit();
  const [pop, setPop] = useState<Pop | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useOwlCues(useCallback((cue) => setPop(cue), []));
  useEffect(() => {
    if (!pop) return;
    timer.current = setTimeout(() => setPop(null), SHOW_MS);
    return () => clearTimeout(timer.current);
  }, [pop]);

  const ready = useCallback(
    (rive: RiveHandle) => {
      const numbers = riveNumbers(outfit);
      for (const slot of OWL_SLOTS) rive.setNumber(slot, numbers[slot]);
      if (pop) rive.trigger(pop.kind);
    },
    [outfit, pop],
  );

  if (!pop) return null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 0, justifyContent: "flex-end" }}>
      <AnimatedView
        key={pop.id}
        entering={still ? undefined : FadeInDown.springify().damping(16)}
        exiting={still ? undefined : FadeOutDown}
        className="flex-row items-end pl-4"
        style={{ marginBottom: insets.bottom + 84 }}
      >
        <Pressable accessibilityRole="button" accessibilityLabel={t("owl.unlock.close")} onPress={() => setPop(null)} className="flex-row items-end">
          <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: SIZE, height: SIZE }}>
            {still ? <Image source={OWL_STILL} contentFit="contain" style={{ width: SIZE, height: SIZE }} /> : <RiveCanvas key={pop.id} source={OWL_RIV} artboard="Owl" machine="Owl" style={{ width: SIZE, height: SIZE }} onReady={ready} />}
          </View>
          <View accessibilityRole="alert" className="mb-14 max-w-56 rounded-2xl rounded-bl-sm border border-line bg-surface px-3.5 py-2.5">
            <Text className="font-sans-extrabold text-sm text-fg">{t(`owl.pop.${pop.kind}.${pop.context}`)}</Text>
          </View>
        </Pressable>
      </AnimatedView>
    </View>
  );
}
