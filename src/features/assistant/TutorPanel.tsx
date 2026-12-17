import { useCallback } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChatView } from "./ChatView";

/**
 * CozX in tutor mode for the current lesson, shown as a tab in the player. The player passes `positionMs` so a
 * question carries the moment it was asked at, and `onSeek` so a cited moment in an answer jumps the video there.
 */
export function TutorPanel({
  courseId,
  lessonId,
  positionMs,
  onSeek,
  onOpenQnA,
  keyboardOffset,
  initialQuestion,
}: {
  courseId: string;
  lessonId?: string;
  positionMs?: () => number;
  onSeek?: (seconds: number) => void;
  onOpenQnA?: () => void;
  keyboardOffset?: number;
  /** A passage the learner asked about; it opens in the composer, ready to send. */
  initialQuestion?: string;
}) {
  const insets = useSafeAreaInsets();
  const context = useCallback(() => {
    const position = positionMs?.();
    return { courseId, ...(lessonId ? { lessonId } : {}), ...(position !== undefined ? { positionMs: Math.round(position) } : {}) };
  }, [courseId, lessonId, positionMs]);

  return (
    <View className="flex-1">
      <ChatView placement="lesson_player" context={context} onSeek={onSeek} onOpenQnA={onOpenQnA} keyboardOffset={keyboardOffset} bottomInset={insets.bottom} initialQuestion={initialQuestion} />
    </View>
  );
}
