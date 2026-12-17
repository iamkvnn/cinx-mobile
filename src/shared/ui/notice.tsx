import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./text";
import { alpha, colors } from "./theme";

export type NoticeTone = "info" | "ok" | "warn" | "bad";

const TONES: Record<NoticeTone, { box: string; text: string; Glyph: LucideIcon; color: string }> = {
  info: { box: "bg-brand-subtle", text: "text-brand", Glyph: Info, color: colors.brand },
  ok: { box: "bg-ok-subtle", text: "text-ok-strong", Glyph: CircleCheck, color: colors.ok },
  warn: { box: "bg-warn-subtle", text: "text-warn-strong", Glyph: TriangleAlert, color: colors.warn },
  bad: { box: "bg-bad-subtle", text: "text-bad-strong", Glyph: CircleAlert, color: colors.bad },
};

interface NoticeProps {
  tone?: NoticeTone;
  /** banner: one bold line with the tone's icon; card: a title, a text and the one action; row: a quiet line, an alert when bad. */
  variant?: "banner" | "card" | "row";
  title?: string;
  /** The card's body under its title. */
  text?: string;
  /** Replaces the tone's icon (the card's). */
  icon?: LucideIcon;
  children?: ReactNode;
  action?: ReactNode;
}

/** A notice placed where it happened: what went wrong or changed, and the one thing to do about it. */
export function Notice({ tone = "info", variant = "banner", title, text, icon, children, action }: NoticeProps) {
  const { box, text: toneText, Glyph, color } = TONES[tone];
  const Mark = icon ?? Glyph;
  if (variant === "card") {
    return (
      <View accessibilityRole="alert" className={`flex-row gap-3 rounded-xl border p-3.5 ${box}`} style={{ borderColor: alpha(color, tone === "bad" ? 0.25 : 0.3) }}>
        <View className="mt-0.5">
          <Mark size={16} color={color} />
        </View>
        <View className="flex-1 gap-1.5">
          {title ? <Text className="font-sans-extrabold text-sm">{title}</Text> : null}
          {text ? <Text className="font-sans text-xs leading-5 text-fg-muted">{text}</Text> : null}
          {action}
        </View>
      </View>
    );
  }
  if (variant === "row") {
    const bad = tone === "bad";
    return (
      <View accessibilityRole={bad ? "alert" : undefined} className={`flex-row items-center gap-3 rounded-lg px-4 py-3 ${bad ? "bg-bad-subtle" : "bg-soft"}`}>
        {bad ? <CircleAlert size={20} color={colors.bad} /> : null}
        <Text className={`font-sans flex-1 text-sm ${bad ? "text-bad-strong" : "text-fg-muted"}`}>{children}</Text>
        {action}
      </View>
    );
  }
  return (
    <View accessibilityRole="alert" className={`flex-row items-start gap-2.5 rounded-xl p-3 ${box}`}>
      <Mark size={17} color={color} />
      <View className="flex-1 gap-1">
        <Text className={`font-sans-bold text-[12.5px] leading-[18px] ${toneText}`}>{children}</Text>
        {action}
      </View>
    </View>
  );
}
