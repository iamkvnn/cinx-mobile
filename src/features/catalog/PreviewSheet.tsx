import { useQuery } from "@tanstack/react-query";
import { useVideoPlayer, VideoView } from "expo-video";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { ArticleLesson } from "@/features/player/ArticleLesson";
import { ArticleLessonApi, VideoLessonApi } from "@/shared/api/endpoints/course-api";
import { ErrorState, Sheet } from "@/shared/ui";
import type { CourseLesson } from "./course-model";

/** A preview lesson played without buying (cinx-web PreviewLessonDialog): the video or the article in a sheet. */
export function PreviewSheet({ courseId, lesson, onClose }: { courseId: string; lesson: CourseLesson | null; onClose: () => void }) {
  return (
    <Sheet open={lesson !== null} onClose={onClose} title={lesson?.title}>
      {lesson ? <Preview key={lesson.id} courseId={courseId} lesson={lesson} /> : null}
    </Sheet>
  );
}

function Preview({ courseId, lesson }: { courseId: string; lesson: CourseLesson }) {
  const { t } = useTranslation("course");
  const article = lesson.kind === "ARTICLE";
  const content = useQuery({
    queryKey: ["course", courseId, "preview", lesson.id],
    queryFn: async () =>
      article
        ? { article: (await ArticleLessonApi.getArticleByLessonId(courseId, lesson.id)).data ?? null, video: null }
        : { article: null, video: (await VideoLessonApi.getVideoByLessonId(courseId, lesson.id)).data?.videoUrl ?? null },
    retry: 1,
  });

  if (content.isPending) return <ActivityIndicator className="py-16" />;
  if (content.isError || !(content.data.article || content.data.video)) return <ErrorState message={t("preview.failed")} onRetry={() => void content.refetch()} />;
  if (content.data.video) return <Video url={content.data.video} />;
  return (
    <ScrollView className="px-4">
      <ArticleLesson article={content.data.article} title={lesson.title} />
    </ScrollView>
  );
}

function Video({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return (
    <View className="aspect-video w-full bg-ink">
      <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls />
    </View>
  );
}
