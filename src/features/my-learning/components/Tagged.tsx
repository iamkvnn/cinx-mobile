import type { ReactNode } from "react";
import { Text as RNText, type TextProps } from "react-native";
import { Text } from "@/shared/ui";

/** A translated string that carries <b>…</b> or <em>…</em>, drawn as nested Text (the web's `Trans`). */
export function Tagged({ text, b = "font-sans-extrabold text-fg", em = "text-brand", className = "", ...props }: TextProps & { text: string; b?: string; em?: string; className?: string }) {
  const parts: ReactNode[] = [];
  const re = /<(b|em)>(.*?)<\/\1>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <RNText key={match.index} className={match[1] === "b" ? b : em}>
        {match[2]}
      </RNText>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <Text className={className} {...props}>
      {parts}
    </Text>
  );
}
