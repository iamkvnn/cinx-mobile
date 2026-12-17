import type { QueryClient } from "@tanstack/react-query";

/** Query keys written once: a screen and the code that refreshes it name the same entry. A root refreshes everything beneath it. */
export const rootKeys = {
  cart: ["cart"] as const,
  wishlist: ["wishlist"] as const,
  myLearning: ["my-learning"] as const,
  studyPlan: ["study-plan"] as const,
  week: ["week"] as const,
  assistant: ["assistant"] as const,
  learningPaths: ["learning-paths"] as const,
  reviews: ["reviews"] as const,
  auth: ["auth"] as const,
};

export const courseKeys = {
  detail: (courseId: string) => ["courses", courseId, "detail"] as const,
  curriculum: (courseId: string) => ["courses", courseId, "curriculum"] as const,
  /** My progress in the course: the course page and the player read this one entry. */
  progress: (courseId: string) => ["courses", courseId, "progress"] as const,
  related: (courseId: string, categoryId: string | undefined) => ["courses", courseId, "related", categoryId] as const,
  instructorCount: (instructorId: string | undefined) => ["courses", "instructor-count", instructorId] as const,
  categories: ["courses", "categories"] as const,
  enrolledIds: ["enrollments", "ids"] as const,
};

export const learningKeys = {
  /** Without a course id it is the prefix that covers every course's. */
  lastActivity: (courseId?: string) => (courseId === undefined ? (["learning", "last-activity"] as const) : (["learning", "last-activity", courseId] as const)),
};

export const wishlistKeys = {
  all: rootKeys.wishlist,
  items: ["wishlist", "items"] as const,
};

export const studyPlanKeys = {
  all: rootKeys.studyPlan,
  week: (weekStart: string | undefined) => ["study-plan", weekStart] as const,
};

export const reviewKeys = {
  all: (courseId: string) => ["reviews", courseId] as const,
  list: (courseId: string) => ["reviews", courseId, "list"] as const,
  stats: (courseId: string) => ["reviews", courseId, "stats"] as const,
};

export const qnaKeys = {
  all: (courseId: string) => ["qna", courseId] as const,
  answers: (courseId: string, questionId: string | undefined) => ["qna", courseId, "answers", questionId] as const,
  replies: (courseId: string, answerId: string | undefined) => ["qna", courseId, "replies", answerId] as const,
  similar: (courseId: string, lessonId: string | undefined, text: string) => ["qna", courseId, "similar", lessonId ?? "all", text] as const,
};

export const instructorKeys = {
  one: (instructorId: string) => ["instructors", instructorId] as const,
  courses: (instructorId: string, categoryId: string | undefined, sort: string) => ["instructors", instructorId, "courses", categoryId ?? "", sort] as const,
};

/** What shows a study plan: the plan, "Học tập của tôi" and the week. */
export const planRoots = [rootKeys.studyPlan, rootKeys.myLearning, rootKeys.week];

/** Refreshes every root in the list, once each. */
export function invalidateRoots(queryClient: QueryClient, roots: readonly (readonly unknown[])[]) {
  return Promise.all(roots.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}
