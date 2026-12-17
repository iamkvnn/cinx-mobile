import { useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useTranslation } from "react-i18next";
import { ArrowRight, FileText } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import Markdown, { type ASTNode } from "react-native-markdown-display";
import type { ArticleLessonResponse } from "@/shared/types";
import { Button, ErrorState, Text, colors, haptic } from "@/shared/ui";
import { askMenu } from "./ask-menu";

const markdownStyle = {
  body: { color: colors.fg, fontFamily: "NotoSans_400Regular", fontSize: 16, lineHeight: 24 },
  heading1: { fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 24, marginTop: 12, marginBottom: 8 },
  heading2: { fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 20, marginTop: 12, marginBottom: 6 },
  heading3: { fontFamily: "PlusJakartaSans_800ExtraBold", fontSize: 18, marginTop: 10, marginBottom: 4 },
  strong: { fontFamily: "NotoSans_700Bold" },
  link: { color: colors.brand },
  code_inline: { backgroundColor: colors.canvas, color: colors.fg, borderRadius: 4, paddingHorizontal: 4 },
  code_block: { backgroundColor: colors.canvas, borderColor: colors.line, borderRadius: 8, padding: 10 },
  fence: { backgroundColor: colors.canvas, borderColor: colors.line, borderRadius: 8, padding: 10 },
  blockquote: { backgroundColor: colors.canvas, borderLeftColor: colors.brand, borderRadius: 4 },
} as const;

/** The words of a markdown node, for the quote a long-pressed paragraph sends. */
const plain = (node: ASTNode): string => (node.children?.length ? node.children.map(plain).join(node.type === "softbreak" ? "\n" : "") : node.content ?? "");

const isText = (a: ArticleLessonResponse) => /markdown|text\/plain/i.test(a.fileType ?? "") || /\.(md|markdown|txt)$/i.test(a.fileName ?? "");

/**
 * An article: markdown or plain text is drawn here; any other document (PDF, slides) opens in the in-app browser.
 * With `onAsk`, a long press on a paragraph offers to ask CozX about it.
 */
export function ArticleLesson({ article, title, onAsk }: { article: ArticleLessonResponse | null; title: string; onAsk?: (quote: string) => void }) {
  const { t } = useTranslation("player");
  const { t: m } = useTranslation("mLearn");
  const url = article?.articleUrl;
  const inline = Boolean(article && isText(article));
  const body = useQuery({
    queryKey: ["player", "article", url],
    enabled: Boolean(url) && inline,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await fetch(url!);
      if (!res.ok) throw new Error(`article ${res.status}`);
      return res.text();
    },
  });

  if (!article || !url) {
    return (
      <View className="items-center justify-center rounded-xl bg-surface px-4 py-10">
        <Text className="text-center font-sans-semibold text-sm text-fg-muted">{t("article.empty")}</Text>
      </View>
    );
  }

  const open = () => void WebBrowser.openBrowserAsync(url);
  // the document frame: a bar with the file name and "open", then the text (cinx-web ArticleLesson)
  return (
    <View className="overflow-hidden rounded-xl bg-surface">
      <View className="h-12 flex-row items-center gap-2.5 border-b border-line px-4">
        <FileText size={16} color={colors.fgSubtle} />
        <Text numberOfLines={1} className="min-w-0 flex-1 font-sans-extrabold text-sm">{article.fileName || title}</Text>
        <Pressable accessibilityRole="link" onPress={open} className="flex-row items-center gap-1.5">
          <Text className="font-sans-extrabold text-sm text-brand">{t("article.open")}</Text>
          <ArrowRight size={16} color={colors.brand} />
        </Pressable>
      </View>
      {inline ? (
        body.isPending ? (
          <View className="items-center p-8"><ActivityIndicator color={colors.brand} /></View>
        ) : body.isError ? (
          <ErrorState message={m("player.article.loadFailed")} onRetry={() => void body.refetch()} />
        ) : (
          <View className="p-4">
            <Markdown
              style={markdownStyle}
              rules={onAsk ? {
                paragraph: (node, children, _parent, styles) => (
                  <Pressable key={node.key} delayLongPress={380} onLongPress={() => { haptic.tap(); askMenu(t, plain(node), onAsk); }} style={styles._VIEW_SAFE_paragraph}>
                    {children}
                  </Pressable>
                ),
              } : undefined}
              onLinkPress={(link) => { void WebBrowser.openBrowserAsync(link); return false; }}>
              {body.data}
            </Markdown>
          </View>
        )
      ) : (
        <View className="items-center gap-3 p-6">
          <Button variant="soft" icon={FileText} label={m("player.article.openDoc")} onPress={open} className="self-stretch" />
        </View>
      )}
    </View>
  );
}
