import { Image as ExpoImage } from "expo-image";
import { GestureHandlerRootView as RNGHRootView } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import type { ComponentProps, ComponentType } from "react";
import { SafeAreaView as RNSafeAreaView } from "react-native-safe-area-context";
import { styled } from "react-native-css";

// NativeWind 5 maps className only on core React Native components; these third-party ones need the mapping too.
export const SafeAreaView = styled(RNSafeAreaView, { className: "style" });
export const GestureHandlerRootView = styled(RNGHRootView, { className: "style" });
// cast: reanimated's prop types are too deep for styled()'s inference
type AnimatedViewProps = ComponentProps<typeof Animated.View> & { className?: string };
export const AnimatedView = (styled as (c: unknown, m: object) => unknown)(Animated.View, {
  className: "style",
}) as ComponentType<AnimatedViewProps>;
export const Image = styled(ExpoImage, { className: "style" });
