import { memo } from "react";
import { Platform, ScrollView, View } from "react-native";
import MarkdownDisplay from "react-native-markdown-display";
import { colors } from "@/shared/ui";

// react-native-markdown-display takes plain style objects: values come from the shared token colours
const BODY = { fontFamily: "PlusJakartaSans_500Medium", fontSize: 14, lineHeight: 23, color: colors.fg } as const;
const MONO = Platform.select({ ios: "Menlo", default: "monospace" });
const STYLES = {
  body: BODY,
  paragraph: { marginTop: 0, marginBottom: 8 },
  strong: { fontFamily: "PlusJakartaSans_700Bold" },
  em: { fontStyle: "italic" },
  heading1: { ...BODY, fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 18, lineHeight: 28, marginTop: 6, marginBottom: 6 },
  heading2: { ...BODY, fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 16, lineHeight: 24, marginTop: 6, marginBottom: 6 },
  heading3: { ...BODY, fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 15, lineHeight: 22, marginTop: 4, marginBottom: 4 },
  bullet_list: { marginBottom: 6 },
  ordered_list: { marginBottom: 6 },
  list_item: { marginBottom: 2 },
  link: { color: colors.brand, fontFamily: "PlusJakartaSans_600SemiBold", textDecorationLine: "none" },
  blockquote: { backgroundColor: colors.canvas, borderLeftColor: colors.line, borderLeftWidth: 3, paddingHorizontal: 10, marginVertical: 6 },
  code_inline: { backgroundColor: colors.canvas, borderColor: colors.line, borderWidth: 1, borderRadius: 4, paddingHorizontal: 4, fontFamily: MONO, fontSize: 13 },
  code_block: { backgroundColor: colors.canvas, borderColor: colors.line, borderWidth: 1, borderRadius: 8, padding: 10, fontFamily: MONO, fontSize: 13, marginVertical: 6 },
  fence: { backgroundColor: colors.canvas, borderColor: colors.line, borderWidth: 1, borderRadius: 8, padding: 10, fontFamily: MONO, fontSize: 13, marginVertical: 6 },
  hr: { backgroundColor: colors.line, height: 1, marginVertical: 8 },
  table: { borderColor: colors.line, borderWidth: 1, borderRadius: 6, marginVertical: 6 },
  th: { flex: 0, width: 128, padding: 6, fontFamily: "PlusJakartaSans_600SemiBold" },
  td: { flex: 0, width: 128, padding: 6 },
  tr: { borderColor: colors.line, borderBottomWidth: 1, flexDirection: "row" },
} as const;

/** An assistant reply as markdown; a `seek:<seconds>` link (a cited video moment) goes to `onSeek`, other links open outside. */
export const Markdown = memo(function Markdown({ text, onSeek }: { text: string; onSeek?: (seconds: number) => void }) {
  return (
    <MarkdownDisplay
      style={STYLES}
      rules={{
        table: (node, children) => (
          <ScrollView horizontal key={node.key} nestedScrollEnabled>
            <View style={STYLES.table}>{children}</View>
          </ScrollView>
        ),
      }}
      onLinkPress={(url) => {
        if (url.startsWith("seek:")) {
          onSeek?.(Number(url.slice(5)));
          return false;
        }
        return true;
      }}
    >
      {text}
    </MarkdownDisplay>
  );
});
