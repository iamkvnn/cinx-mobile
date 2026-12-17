import { Tabs, useFocusEffect } from "expo-router";
import type { BottomTabBarProps } from "expo-router/build/layouts/Tabs";
import { Compass, House, Library, Sparkles, Tent, type LucideIcon } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { selectCanUseAssistant, useAuthStore } from "@/features/auth";
import { AssistantLauncher } from "@/features/assistant/AssistantLauncher";
import { openAssistant } from "@/features/assistant/launcher-store";
import { ACCESSORY_H, ContinueAccessory } from "@/features/home/components/ContinueAccessory";
import { useContinue } from "@/features/home/continue";
import { colors, Glass, haptic, setSnackbarOffset, TabBarInsetContext } from "@/shared/ui";
import { AnimatedView } from "@/shared/ui/styled";

type TabDef = { name: string; label: [ns: string, key: string]; icon: LucideIcon; ai?: boolean };

// the web's phone tab bar (LearnNav): home, learning, explore, campus and the assistant
const TABS: TabDef[] = [
  { name: "index", label: ["common", "nav.tabHome"], icon: House },
  { name: "learning", label: ["common", "nav.tabLearning"], icon: Library },
  { name: "explore", label: ["common", "nav.tabExplore"], icon: Compass },
  { name: "campus", label: ["campus", "nav.tab"], icon: Tent },
  { name: "assistant", label: ["common", "nav.tabAssistant"], icon: Sparkles, ai: true },
];

const BAR_H = 64;
const GAP = 10; // between the bar and the bottom edge (or the home indicator)
const PAD = 5; // inside the capsule, around the moving pill
const SPRING = { damping: 20, stiffness: 260, mass: 0.7 };
const ACCESSORY_GAP = 8; // between the "Học tiếp" capsule and the bar below it

/** Where the bar sits: off the bottom edge by GAP above the safe area, BAR_H tall. */
function useBarOffset() {
  return Math.max(useSafeAreaInsets().bottom, 6) + GAP;
}

/**
 * The floating tab bar (iOS 26's capsule): a translucent pill off the bottom edge, the current tab marked by a pill
 * that springs across to the next one. CozX keeps its AI tone and opens its sheet instead of switching.
 */
function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const bottom = useBarOffset();
  const canAsk = useAuthStore(selectCanUseAssistant);
  const routes = state.routes.filter((r) => r.name !== "assistant" || canAsk);
  const currentKey = state.routes[state.index]?.key;
  const index = Math.max(0, routes.findIndex((r) => r.key === currentKey));
  const [width, setWidth] = useState(0);
  const slot = width > 0 ? (width - PAD * 2) / routes.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(index * slot, SPRING));
  }, [index, slot, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="absolute left-4 right-4"
      style={[
        { bottom, height: BAR_H, borderRadius: 999 },
        // glass casts its own shadow on iOS; the solid capsule needs elevation (which needs a fill) elsewhere
        Platform.OS === "ios" ? null : { backgroundColor: colors.surface, shadowColor: colors.fg, shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
      ]}
    >
      <Glass style={[StyleSheet.absoluteFill, { borderRadius: 999, borderWidth: Platform.OS === "ios" ? 0 : 1, borderColor: colors.line }]} />
      <View className="flex-1 flex-row" style={{ padding: PAD }}>
      {slot > 0 ? (
        <AnimatedView pointerEvents="none" className="absolute" style={[{ left: PAD, top: PAD, bottom: PAD, width: slot, borderRadius: 999, backgroundColor: colors.brandSubtle }, pill]} />
      ) : null}
      {routes.map((route) => {
        const def = TABS.find((d) => d.name === route.name);
        if (!def) return null;
        const current = route.key === currentKey;
        const tint = def.ai ? colors.ai : current ? colors.brand : colors.fgMuted;
        const Icon = def.icon;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: current }}
            onPress={() => {
              haptic.select();
              if (def.ai) return openAssistant();
              if (!current) navigateToTab(route.key);
            }}
            className="flex-1 items-center justify-center gap-0.5"
          >
            <Icon size={21} color={tint} strokeWidth={current ? 2.4 : 2} />
            <Text numberOfLines={1} className={`px-0.5 text-[11px] ${current ? "font-sans-bold" : "font-sans-semibold"}`} style={{ color: tint }}>
              {t(def.label[1], { ns: def.label[0] })}
            </Text>
          </Pressable>
        );
      })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const offset = useBarOffset();
  const info = useContinue();
  const accessory = info ? ACCESSORY_H + ACCESSORY_GAP : 0;
  const room = offset + BAR_H + accessory;
  // snackbars sit above the bar and the capsule while the tabs are on screen, and back at the edge when a stacked screen covers them
  useFocusEffect(
    useCallback(() => {
      setSnackbarOffset(room);
      return () => setSnackbarOffset(0);
    }, [room]),
  );
  return (
    // tab screens scroll under the bar and the capsule; this much at the end keeps their last row clear of them
    <TabBarInsetContext.Provider value={room}>
      <View className="flex-1">
        <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: "fade" }}>
          {TABS.map((tab) => (
            <Tabs.Screen key={tab.name} name={tab.name} />
          ))}
        </Tabs>
        {info ? <ContinueAccessory info={info} bottom={offset + BAR_H + ACCESSORY_GAP} /> : null}
        <AssistantLauncher />
      </View>
    </TabBarInsetContext.Provider>
  );
}
