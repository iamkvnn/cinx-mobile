import { useEffect, useRef, useState } from "react";
import { Text as RNText, View, type StyleProp, type TextStyle } from "react-native";
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { withDefaults } from "./text";
import { AnimatedView } from "./styled";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const ROLL = { duration: 520, easing: Easing.out(Easing.cubic) };

/** One digit: a column 0-9 (and 0 again, so 9 to 0 rolls on) that slides to the new digit in the direction of change. */
function Digit({ digit, dir, cell, textClass, textStyle }: { digit: number; dir: 1 | -1; cell: { w: number; h: number }; textClass: string; textStyle: StyleProp<TextStyle> }) {
  const pos = useSharedValue(digit);
  const shown = useRef(digit);
  const target = useRef(digit);
  useEffect(() => {
    if (digit === shown.current) return;
    const step = dir > 0 ? (digit - shown.current + 10) % 10 : -((shown.current - digit + 10) % 10);
    shown.current = digit;
    target.current += step;
    pos.set(withTiming(target.current, ROLL));
  }, [digit, dir, pos]);
  const column = useAnimatedStyle(() => ({ transform: [{ translateY: -((((pos.get() % 10) + 10) % 10) * cell.h) }] }));
  return (
    <View style={{ width: cell.w, height: cell.h, overflow: "hidden" }}>
      <AnimatedView style={column}>
        {DIGITS.map((d, i) => (
          <RNText key={i} className={textClass} style={[textStyle, { height: cell.h, textAlign: "center" }]}>
            {d}
          </RNText>
        ))}
      </AnimatedView>
    </View>
  );
}

/**
 * A number whose changed digits roll vertically (iOS's numericText) while the others stay put. Digits sit in equal
 * cells so the figure does not jitter; positions count from the right, so a new leading digit does not shift the rest.
 */
export function RollingNumber({ value, format = String, style, className = "" }: { value: number; format?: (n: number) => string; style?: StyleProp<TextStyle>; className?: string }) {
  const text = format(value);
  const [previous, setPrevious] = useState(value);
  const [dir, setDir] = useState<1 | -1>(1);
  if (previous !== value) {
    setPrevious(value);
    setDir(value >= previous ? 1 : -1);
  }
  const [cell, setCell] = useState<{ w: number; h: number } | null>(null);
  const textClass = withDefaults(className, "font-sans", "text-base", "text-fg");
  const textStyle: StyleProp<TextStyle> = [style, { fontVariant: ["tabular-nums"] }];
  const chars = Array.from(text);

  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text} importantForAccessibility="yes">
      {/* a hidden "0" gives the digit cell its size in this text's own font */}
      <RNText
        accessibilityElementsHidden
        importantForAccessibility="no"
        className={textClass}
        style={[textStyle, { position: "absolute", opacity: 0 }]}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (!cell || Math.abs(cell.w - width) > 0.5 || Math.abs(cell.h - height) > 0.5) setCell({ w: width, h: height });
        }}
      >
        0
      </RNText>
      {cell ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="flex-row items-center">
          {chars.map((ch, i) => {
            const fromRight = chars.length - 1 - i;
            return /\d/.test(ch) ? (
              <Digit key={`d${fromRight}`} digit={Number(ch)} dir={dir} cell={cell} textClass={textClass} textStyle={textStyle} />
            ) : (
              <RNText key={`s${fromRight}`} className={textClass} style={textStyle}>
                {ch}
              </RNText>
            );
          })}
        </View>
      ) : (
        <RNText className={textClass} style={textStyle}>
          {text}
        </RNText>
      )}
    </View>
  );
}
