import { X } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Platform, Pressable, Text as RNText, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { AnimatedView, GestureHandlerRootView } from "./styled";
import { colors } from "./theme";

export type Detent = "half" | "full";

const HALF = 0.55; // of the window
const FLOAT = 8; // iOS: the gap between a floating sheet and the screen edge
const IOS_RADIUS = 38; // the screen's corner (about 46) less the gap, so the corners stay concentric
const ANDROID_RADIUS = 28; // Material 3 bottom sheet
const SPRING = { damping: 26, stiffness: 280, mass: 0.8, overshootClamping: true };

/**
 * A bottom sheet with detents. The visible height `vis` runs from 0 (closed) up to the highest detent; dragging the
 * header moves it, and letting go snaps to the nearest detent or closes. The children get the height that is left.
 */
export function DetentSheet({ open, onClose, title, children, detents }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; detents: Detent[] }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height: windowH } = useWindowDimensions();
  const ios = Platform.OS === "ios";
  const [mounted, setMounted] = useState(open);

  const fullH = windowH - insets.top - 8;
  const snaps = useMemo(() => {
    const heights = detents.map((d) => (d === "full" ? fullH : Math.min(fullH, windowH * HALF)));
    return Array.from(new Set(heights)).sort((a, b) => a - b);
  }, [detents, fullH, windowH]);
  const lowest = snaps[0];
  const highest = snaps[snaps.length - 1];

  const vis = useSharedValue(0);
  const start = useSharedValue(0);

  // the modal stays up through the closing animation, so it is mounted by `mounted`, not by `open`
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) {
      vis.set(withSpring(lowest, SPRING));
    } else {
      vis.set(withTiming(0, { duration: 220, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(setMounted, false);
      }));
    }
  }, [open, lowest, vis]);

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    failOffsetX: [-24, 24],
    onBegin: () => {
      "worklet";
      start.set(vis.get());
    },
    onUpdate: (e) => {
      "worklet";
      vis.set(Math.max(0, Math.min(highest, start.get() - e.translationY)));
    },
    onDeactivate: (e) => {
      "worklet";
      // aim where the flick would carry the sheet, then take the nearest of: closed, or a detent
      const aim = vis.get() - e.velocityY * 0.2;
      let target = 0;
      for (let i = 0; i < snaps.length; i++) if (Math.abs(snaps[i] - aim) < Math.abs(target - aim)) target = snaps[i];
      if (target === 0) scheduleOnRN(onClose);
      else vis.set(withSpring(target, SPRING));
    },
  });

  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, vis.get() / lowest) }));
  const sheet = useAnimatedStyle(() => {
    const gap = ios ? interpolate(vis.get(), [lowest, fullH], [FLOAT, 0], "clamp") : 0;
    const top = ios ? IOS_RADIUS : ANDROID_RADIUS;
    return {
      height: vis.get(),
      marginHorizontal: gap,
      marginBottom: gap,
      borderTopLeftRadius: top,
      borderTopRightRadius: top,
      borderBottomLeftRadius: ios ? IOS_RADIUS * (gap / FLOAT) : 0,
      borderBottomRightRadius: ios ? IOS_RADIUS * (gap / FLOAT) : 0,
    };
  });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView className="flex-1 justify-end">
        <AnimatedView pointerEvents="none" className="absolute inset-0 bg-scrim" style={scrim} />
        <Pressable accessibilityLabel="Close" className="absolute inset-0" onPress={onClose} />
        <AnimatedView
          className="overflow-hidden bg-surface"
          style={[sheet, { elevation: 16, shadowColor: colors.fg, shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: -4 } }]}
        >
          <GestureDetector gesture={pan}>
            <View collapsable={false}>
              <View
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={t("ux.sheet.handle")}
                accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                onAccessibilityAction={(e) => {
                  if (e.nativeEvent.actionName === "increment") vis.set(withSpring(highest, SPRING));
                  else if (vis.get() > lowest + 1) vis.set(withSpring(lowest, SPRING));
                  else onClose();
                }}
                className="items-center pb-1 pt-2.5"
              >
                <View className="h-1.5 w-10 rounded-full bg-line-strong" />
              </View>
              {title ? (
                <View className="flex-row items-center justify-between px-5 pb-2 pt-2">
                  <RNText numberOfLines={1} className="flex-1 font-sans-extrabold text-lg text-fg">
                    {title}
                  </RNText>
                  <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={onClose}>
                    <X size={22} color={colors.fgMuted} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          </GestureDetector>
          <View className="flex-1" style={{ paddingBottom: insets.bottom + 12 }}>
            {children}
          </View>
        </AnimatedView>
      </GestureHandlerRootView>
    </Modal>
  );
}
