import type { QuizLessonResponse } from "@/shared/types/course";
import { QuizIntro } from "./QuizIntro";
import { QuizResult } from "./QuizResult";
import { QuizReview } from "./QuizReview";
import { QuizRun } from "./QuizRun";
import { useQuizSession } from "./quiz-session";

interface Props {
  courseId: string;
  lessonId: string;
  title: string;
  quiz: QuizLessonResponse | null;
  /** After a submit: progress and locks change (a submitted quiz counts as done). */
  onSubmitted: () => void;
  onNext?: () => void;
  nextTitle?: string;
}

/** Quiz: start card with attempts, one question at a time with a timer, the result, review and retry. */
export function QuizLesson({ courseId, lessonId, title, quiz, onSubmitted, onNext, nextTitle }: Props) {
  const state = useQuizSession({ courseId, lessonId, quiz, onSubmitted });
  const { view, review, closeReview } = state;

  if (view === "review" && review) {
    return <QuizReview session={review.session} questions={review.questions} title={title} onExit={closeReview} />;
  }
  if (view === "run") return <QuizRun quiz={quiz} state={state} />;
  if (view === "result" && state.session) return <QuizResult state={state} title={title} onNext={onNext} nextTitle={nextTitle} />;
  return <QuizIntro quiz={quiz} state={state} />;
}
