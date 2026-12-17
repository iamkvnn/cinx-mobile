import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ErrorState, Button, Skeleton, Text, colors } from "@/shared/ui";
import { ArticleLesson } from "./ArticleLesson";
import { AssignmentLesson } from "./AssignmentLesson";
import type { LessonContent, PlayerOutline } from "./data";
import { LockedLesson } from "./LockedLesson";
import type { JourneyLesson } from "./model";
import { QuizLesson } from "./QuizLesson";
import { WebLessonCard } from "./WebLessonCard";

interface Props {
  courseId: string;
  lesson: JourneyLesson;
  next?: JourneyLesson;
  outline: PlayerOutline;
  byId: Map<string, JourneyLesson>;
  content: UseQueryResult<LessonContent>;
  /** The prerequisites still missing when the lesson is locked. */
  lockedMissing?: string[];
  isLocked: boolean;
  done: boolean;
  /** An article's "ask CozX about this passage"; absent when the tutor is off. */
  onAsk?: (passage: string) => void;
  onOpen: (id: string) => void;
  markRead: UseMutationResult<unknown, Error, string>;
  onProgress: () => void;
  onLessonChanged: (lessonId: string) => void;
}

/** What sits under the lesson head for each kind of lesson: its content, or why there is none. Video is the pinned stage, not here. */
export function LessonBody({ courseId, lesson, next, outline, byId, content, lockedMissing, isLocked, done, onAsk, onOpen, markRead, onProgress, onLessonChanged }: Props) {
  const { t } = useTranslation("player");
  const data = content.data;
  if (content.isPending) return <Skeleton className="h-40 w-full" />;
  if (isLocked) {
    const ids = lockedMissing ?? [];
    return (
      <LockedLesson
        lesson={lesson}
        prerequisites={ids.map((id) => byId.get(id)).filter((l): l is NonNullable<typeof l> => Boolean(l)).map((l) => ({ lesson: l, done: outline.completed.has(l.id) }))}
        onOpen={onOpen}
      />
    );
  }
  if (content.isError || !data) return <ErrorState onRetry={() => void content.refetch()} />;
  if (data.kind === "LAB") return <WebLessonCard courseId={courseId} lessonId={lesson.id} title={lesson.title} />;
  if (data.kind === "ASSIGNMENT") {
    return (
      <AssignmentLesson
        key={lesson.id}
        lessonId={lesson.id}
        assignment={data.assignment}
        submission={data.submission}
        onSubmitted={() => {
          onProgress();
          onLessonChanged(lesson.id);
        }}
      />
    );
  }
  if (data.kind === "ARTICLE") {
    return (
      <>
        <ArticleLesson article={data.article} title={lesson.title} onAsk={onAsk} />
        {done ? (
          <View className="h-11 flex-row items-center gap-1.5 self-start rounded-md bg-ok-subtle px-3.5">
            <Check size={16} color={colors.okStrong} strokeWidth={3} />
            <Text className="font-sans-extrabold text-sm text-ok-strong">{t("article.read")}</Text>
          </View>
        ) : (
          <>
            <Button variant="pop" icon={Check} label={t("article.markRead")} loading={markRead.isPending} onPress={() => markRead.mutate(lesson.id)} className="self-start" />
            {markRead.isError ? <Text className="font-sans text-sm text-bad">{t("article.failed")}</Text> : null}
          </>
        )}
      </>
    );
  }
  if (data.kind === "QUIZ") {
    return (
      <QuizLesson
        key={lesson.id}
        courseId={courseId}
        lessonId={lesson.id}
        title={lesson.title}
        quiz={data.quiz}
        onSubmitted={onProgress}
        onNext={next ? () => onOpen(next.id) : undefined}
        nextTitle={next?.title}
      />
    );
  }
  return null;
}
