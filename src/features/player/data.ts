import { useQuery } from "@tanstack/react-query";
import { ArticleLessonApi, AssignmentLessonApi, CourseApi, QuizLessonApi, VideoLessonApi, VideoQuestionApi } from "@/shared/api/endpoints/course-api";
import { AssignmentApi, CertificateApi, LearningProgressApi, QuizSessionApi, VideoTrackingApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import { courseProgressQuery, orNullOn404 } from "@/shared/query/course-queries";
import { courseKeys } from "@/shared/query/keys";
import type {
  ArticleLessonResponse,
  AssignmentLessonResponse,
  AssignmentSubmissionResponse,
  LearningItemProgressResponse,
  QuizLessonResponse,
  QuizSessionResponse,
  VideoLessonResponse,
} from "@/shared/types";
import { chaptersOf, type JourneyChapter, type JourneyLesson } from "./model";

/** Query keys of the player; a completion invalidates progress (the course page reads it too) and locks. */
export const playerKeys = {
  progress: courseKeys.progress,
  locks: (courseId: string) => ["player", courseId, "locks"] as const,
  lesson: (courseId: string, lessonId: string) => ["player", courseId, "lesson", lessonId] as const,
  notes: (courseId: string) => ["player", courseId, "notes"] as const,
  videoQuestions: (courseId: string, lessonId: string) => ["player", courseId, "video-questions", lessonId] as const,
  quizSessions: (lessonId: string) => ["player", "quiz-sessions", lessonId] as const,
};

/** The course frame: course, published outline, my progress, locks and certificate. */
export function usePlayerCourse(courseId: string) {
  const course = useQuery({
    queryKey: ["player", courseId, "course"],
    queryFn: async ({ signal }) => (await CourseApi.getReadableCourseById(courseId, { signal })).data ?? null,
    retry: (count, error) => ![403, 404].includes(toApiError(error)?.status ?? 0) && count < 2,
  });
  const curriculum = useQuery({
    queryKey: ["player", courseId, "curriculum"],
    queryFn: async () => (await CourseApi.getReadableCurriculum(courseId)).data ?? null,
    enabled: course.isSuccess,
  });
  const progress = useQuery({ ...courseProgressQuery(courseId), enabled: course.isSuccess });
  const locks = useQuery({
    queryKey: playerKeys.locks(courseId),
    queryFn: async ({ signal }) => (await LearningProgressApi.getLocks(courseId, { signal })).data?.locks ?? {},
    enabled: course.isSuccess,
    retry: false,
  });
  const certificate = useQuery({
    queryKey: ["player", courseId, "certificate"],
    queryFn: () => orNullOn404(() => CertificateApi.getMyCertificate(courseId)),
    enabled: Boolean(course.data?.hasCertificate),
    retry: false,
  });
  return { course, curriculum, progress, locks, certificate };
}

export interface PlayerOutline {
  chapters: JourneyChapter[];
  lessons: JourneyLesson[];
  completed: Set<string>;
  items: Map<string, LearningItemProgressResponse>;
  /** Lesson id to the prerequisite ids still missing. */
  locks: Map<string, string[]>;
}

export function outlineOf(
  curriculum: Parameters<typeof chaptersOf>[0],
  items: Map<string, LearningItemProgressResponse> | undefined,
  locks: Record<string, string[]> | undefined,
): PlayerOutline {
  const chapters = chaptersOf(curriculum);
  const all = items ?? new Map<string, LearningItemProgressResponse>();
  return {
    chapters,
    lessons: chapters.flatMap((c) => c.lessons),
    completed: new Set([...all.values()].filter((i) => i.isCompleted && i.itemId).map((i) => i.itemId!)),
    items: all,
    locks: new Map(Object.entries(locks ?? {})),
  };
}

export type LessonContent =
  | { kind: "VIDEO"; video: VideoLessonResponse | null; resumeSeconds: number | null }
  | { kind: "ARTICLE"; article: ArticleLessonResponse | null }
  | { kind: "QUIZ"; quiz: QuizLessonResponse | null }
  | { kind: "ASSIGNMENT"; assignment: AssignmentLessonResponse | null; submission: AssignmentSubmissionResponse | null }
  /** Labs are done on the web; the app loads nothing for them. */
  | { kind: "LAB" }
  | { kind: "LOCKED"; missing: string[] };

/** 403 LESSON_LOCKED carries the prerequisites still missing (backend PrerequisiteService). */
function lockedBy(error: unknown): string[] | null {
  const apiError = toApiError(error);
  if (apiError?.status !== 403 || apiError.code !== "LESSON_LOCKED") return null;
  const ids = (apiError.body as { missingPrerequisiteIds?: unknown }).missingPrerequisiteIds;
  return Array.isArray(ids) ? ids.map(String) : [];
}

/** One lesson's content by type; a lock answer becomes the LOCKED variant, not an error. */
export function useLessonContent(courseId: string, lesson: JourneyLesson | undefined) {
  return useQuery({
    queryKey: playerKeys.lesson(courseId, lesson?.id ?? ""),
    enabled: Boolean(lesson),
    queryFn: async (): Promise<LessonContent> => {
      const target = lesson!;
      try {
        if (target.kind === "ARTICLE") {
          return { kind: "ARTICLE", article: (await ArticleLessonApi.getArticleByLessonId(courseId, target.id)).data ?? null };
        }
        if (target.kind === "QUIZ") {
          return { kind: "QUIZ", quiz: (await QuizLessonApi.getQuizByLessonId(courseId, target.id)).data ?? null };
        }
        if (target.kind === "LAB") return { kind: "LAB" };
        if (target.kind === "ASSIGNMENT") {
          const assignment = (await AssignmentLessonApi.getAssigmentByLessonId(courseId, target.id)).data ?? null;
          const submission = await orNullOn404(() => AssignmentApi.getAssignmentSubmission({ assignmentId: target.id }));
          return { kind: "ASSIGNMENT", assignment, submission };
        }
        const video = (await VideoLessonApi.getVideoByLessonId(courseId, target.id)).data ?? null;
        const history = await orNullOn404(() => VideoTrackingApi.getVideoLessonTrackingHistory(courseId, target.id)).catch(() => null);
        return { kind: "VIDEO", video, resumeSeconds: history?.currentPosition ?? null };
      } catch (error) {
        const missing = lockedBy(error);
        if (missing) return { kind: "LOCKED", missing };
        throw error;
      }
    },
    retry: (count, error) => !lockedBy(error) && count < 1,
  });
}

/** A video lesson's checkpoints by time, and the ids of those already answered. */
export function useVideoQuestions(courseId: string, lessonId: string) {
  return useQuery({
    queryKey: playerKeys.videoQuestions(courseId, lessonId),
    queryFn: async () => {
      const [questions, submissions] = await Promise.all([
        VideoQuestionApi.getQuestionsByLessonId(courseId, lessonId).then((r) => r.data ?? []),
        VideoTrackingApi.getVideoQuestionSubmissions(courseId, lessonId).then((r) => r.data ?? []),
      ]);
      return {
        questions: [...questions].sort((a, b) => (a.timestampSeconds ?? 0) - (b.timestampSeconds ?? 0)),
        answeredIds: submissions.map((s) => s.videoAssessmentId).filter((id): id is string => Boolean(id)),
      };
    },
    // an answer is saved on the server: a visit starts from what it says, not from a minute-old copy
    refetchOnMount: "always",
  });
}

/** The learner's quiz attempts for a lesson, newest first. */
export const listQuizSessions = (lessonId: string): Promise<QuizSessionResponse[]> =>
  QuizSessionApi.getQuizSessions(lessonId, { page: 1, size: 20, sort: JSON.stringify({ startTime: "DESC" }) }).then((r) => r.data ?? []);

export function useQuizSessions(lessonId: string) {
  return useQuery({ queryKey: playerKeys.quizSessions(lessonId), queryFn: () => listQuizSessions(lessonId), refetchOnMount: "always" });
}
