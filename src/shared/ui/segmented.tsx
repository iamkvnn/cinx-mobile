import { useEffect, useRef, useState } from "react";
import { Pressable, Text as RNText, View } from "react-native";
import { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { haptic } from "./motion";
import { AnimatedView } from "./styled";
import { colors } from "./theme";

export type SegmentedOption<V extends string = string> = { value: V; label: string; count?: number };

const PAD = 3;
const SPRING = { damping: 22, stiffness: 340, mass: 0.7 };

/**
 * A segmented control: a soft track with a raised thumb that springs to the chosen segment. For choices that are one
 * content seen several ways (My learning's views, Notes and Q&A), where an underlined tab would suggest separate pages.
 */
export function Segmented<V extends string = string>({ value, onChange, options, accessibilityLabel }: { value: V; onChange: (value: V) => void; options: SegmentedOption<V>[]; accessibilityLabel: string }) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const slot = width > 0 ? (width - PAD * 2) / options.length : 0;
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (slot <= 0) return;
    // the first measure puts the thumb in place without sliding there
    x.set(placed.current ? withSpring(index * slot, SPRING) : index * slot);
    placed.current = true;
  }, [index, slot, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="flex-row rounded-lg bg-soft"
      style={{ padding: PAD }}
    >
      {slot > 0 ? (
        <AnimatedView
          pointerEvents="none"
          className="absolute rounded-md bg-surface"
          style={[
            { left: PAD, top: PAD, bottom: PAD, width: slot, shadowColor: colors.fg, shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
            thumb,
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              haptic.select();
              onChange(option.value);
            }}
            className="h-9 flex-1 flex-row items-center justify-center gap-1.5 px-2"
          >
            <RNText numberOfLines={1} className="shrink font-sans-bold text-sm" style={{ color: selected ? colors.fg : colors.fgMuted }}>
              {option.label}
            </RNText>
            {option.count != null ? (
              <View className="min-w-5 items-center rounded-full px-1" style={{ backgroundColor: selected ? colors.brandSubtle : colors.line }}>
                <RNText className="font-sans-bold text-xs" style={{ color: selected ? colors.brand : colors.fgSubtle }}>
                  {option.count > 99 ? "99+" : option.count}
                </RNText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
