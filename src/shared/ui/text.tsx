import { Text as RNText, type TextProps } from "react-native";

const SIZE_RE = /(^|\s)text-(xs|sm|base|lg|xl|\dxl|\[)/;
const COLOR_RE = /(^|\s)text-(?!(xs|sm|base|lg|xl|\dxl|left|center|right|justify|\[\d))[a-z\[]/;
const FONT_RE = /(^|\s)font-(sans|learn)/;

/**
 * Adds a default family, size and colour only where the caller set none: react-native-css orders utilities
 * alphabetically, so a default `text-base` would beat a caller's `text-3xl` and `text-fg` its `text-brand`.
 */
export function withDefaults(className: string, font: string, size: string, color: string, extra = "") {
  return [FONT_RE.test(className) ? "" : font, SIZE_RE.test(className) ? "" : size, COLOR_RE.test(className) ? "" : color, extra, className]
    .filter(Boolean)
    .join(" ");
}

/** Body text in Plus Jakarta Sans (medium); pass a weight family class (`font-sans-bold`) to change the weight. */
export function Text({ className = "", ...props }: TextProps & { className?: string }) {
  return <RNText className={withDefaults(className, "font-sans", "text-base", "text-fg")} {...props} />;
}
