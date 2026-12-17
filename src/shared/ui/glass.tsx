import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { Platform, View, type ColorValue, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "./theme";

const liquid = Platform.OS === "ios" && isLiquidGlassAvailable();

/**
 * A surface for bars and buttons that float over content. On iOS 26 it is Liquid Glass; everywhere else a solid
 * surface, since a blur is not available and anything see-through would show the content behind it.
 */
export function Glass({ style, children, tint, interactive }: { style?: StyleProp<ViewStyle>; children?: ReactNode; tint?: ColorValue; interactive?: boolean }) {
  if (liquid) {
    return (
      <GlassView style={style} tintColor={tint} isInteractive={interactive} glassEffectStyle="regular">
        {children}
      </GlassView>
    );
  }
  return <View style={[{ backgroundColor: colors.surface }, style]}>{children}</View>;
}
