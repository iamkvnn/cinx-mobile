import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { MessageSquare } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { TextField } from "@/features/profile/fields";
import { CourseQnAApi } from "@/shared/api/endpoints/social-api";
import type { QuestionDto } from "@/shared/types";
import { Button, colors, Text } from "@/shared/ui";
import { qnaKeys } from "@/shared/query/keys";

// learning ignores shorter titles, so asking earlier would only return nothing
const SIMILAR_MIN_CHARS = 8;

/** The ask form: a title, the detail, and the questions already asked that read like the title being typed. */
export function AskForm({ courseId, lessonId, onCancel, onPosted, onOpenSimilar }: { courseId: string; lessonId?: string; onCancel: () => void; onPosted: () => void; onOpenSimilar: (q: QuestionDto) => void }) {
  const { t } = useTranslation("player");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [similarText, setSimilarText] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setSimilarText(title.trim()), 300);
    return () => clearTimeout(id);
  }, [title]);

  const similar = useQuery({
    queryKey: qnaKeys.similar(courseId, lessonId, similarText),
    enabled: similarText.length >= SIMILAR_MIN_CHARS,
    queryFn: async ({ signal }) => (await CourseQnAApi.getSimilarQuestions({ courseId, lessonId, text: similarText }, { signal })).data ?? [],
  });
  const suggestions = similarText.length >= SIMILAR_MIN_CHARS ? (similar.data ?? []) : [];

  const post = useMutation({
    mutationFn: () => CourseQnAApi.createQuestion({ courseId, lessonId, title: title.trim(), content: detail.trim() }),
    onSuccess: onPosted,
  });

  return (
    <View className="gap-3 rounded-lg border-2 border-brand-subtle bg-surface p-3">
      <TextField value={title} onChangeText={setTitle} placeholder={lessonId ? t("qna.askTitle") : t("qna.askTitleCourse")} accessibilityLabel={t("qna.titleLabel")} autoFocus />
      {suggestions.length ? (
        <View className="gap-1 rounded-md bg-canvas p-2">
          <Text className="px-1 font-sans-bold text-xs text-fg-subtle">{t("qna.similarTitle")}</Text>
          {suggestions.map((q) => (
            <Pressable key={q.id} accessibilityRole="button" onPress={() => onOpenSimilar(q)} className="min-h-11 flex-row items-center gap-2 rounded-md px-1 py-1.5 active:bg-soft">
              <MessageSquare size={16} color={colors.fgSubtle} />
              <View className="flex-1">
                <Text numberOfLines={1} className="font-sans-semibold">
                  {q.title}
                </Text>
                <Text className="font-sans text-xs text-fg-subtle">{q.answersCount ? t("qna.answers", { n: q.answersCount }) : t("qna.noAnswers")}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      <TextField value={detail} onChangeText={setDetail} placeholder={t("qna.askDetail")} accessibilityLabel={t("qna.detailLabel")} multiline />
      {post.isError ? (
        <Text accessibilityRole="alert" className="font-sans text-sm text-bad-strong">
          {t("qna.failed")}
        </Text>
      ) : null}
      <View className="flex-row justify-end gap-2">
        <Button variant="secondary" label={t("qna.cancel")} onPress={onCancel} />
        <Button variant="tactile" label={t("qna.post")} disabled={!title.trim() || !detail.trim()} loading={post.isPending} onPress={() => post.mutate()} />
      </View>
    </View>
  );
}
