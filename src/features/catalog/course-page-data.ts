import { useQuery } from "@tanstack/react-query";
import { cartKeys } from "@/features/cart/cart-data";
import { useCoursePlanAccess } from "@/features/plans";
import { CartApi, WishlistApi } from "@/shared/api/endpoints/commerce-api";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { toApiError } from "@/shared/api/errors";
import { completedIdsOf, courseProgressQuery, lastActivityQuery, type CourseProgress } from "@/shared/query/course-queries";
import { courseKeys, wishlistKeys } from "@/shared/query/keys";
import { useEnrolledIds } from "./enrolled";

const RELATED_COUNT = 8;

/** The page needs the summary and which lessons are done, not the per-item rows. */
const completedOf = (data: CourseProgress) => ({ summary: data.summary, completed: completedIdsOf(data.items) });

/** Every query the course page reads: the course, its outline, paths, the viewer's cart, wishlist and progress, and the related rails. */
export function useCoursePage(courseId: string) {
  const course = useQuery({
    queryKey: courseKeys.detail(courseId),
    queryFn: async ({ signal }) => (await CourseApi.getReadableCourseById(courseId, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    enabled: Boolean(courseId),
  });
  const found = course.data ?? null;
  const curriculum = useQuery({
    queryKey: courseKeys.curriculum(courseId),
    queryFn: async () => (await CourseApi.getReadableCurriculum(courseId)).data ?? null,
    enabled: Boolean(found),
  });
  const paths = useQuery({
    queryKey: ["catalog", "featured-paths"],
    queryFn: async () => (await FeaturedApi.getFeaturedPaths()).data ?? [],
    retry: false,
    staleTime: 5 * 60_000,
  });
  const enrolled = useEnrolledIds();
  const owned = Boolean(enrolled.data?.has(courseId));
  const cart = useQuery({
    queryKey: cartKeys.items,
    queryFn: async () => (await CartApi.getCart()).data ?? [],
    enabled: !owned,
    retry: false,
  });
  const wishlist = useQuery({
    queryKey: wishlistKeys.items,
    queryFn: async () => (await WishlistApi.getWishlist()).data ?? [],
    enabled: !owned,
    retry: false,
  });
  const progress = useQuery({
    ...courseProgressQuery(courseId),
    enabled: owned,
    retry: false,
    select: completedOf,
  });
  const last = useQuery({ ...lastActivityQuery(courseId), enabled: owned });
  const instructorId = found?.instructor?.id;
  const instructorCourses = useQuery({
    queryKey: courseKeys.instructorCount(instructorId),
    queryFn: async () => (await CourseApi.getAllCourses({ instructorId, size: 1 })).meta?.totalElements ?? null,
    enabled: Boolean(instructorId),
    staleTime: 5 * 60_000,
  });
  const categoryId = found?.category?.id;
  const related = useQuery({
    queryKey: courseKeys.related(courseId, categoryId),
    queryFn: async () =>
      ((await CourseApi.getAllCourses({ categoryId, size: RELATED_COUNT + 1, sort: '{"rating":"DESC"}' })).data ?? []).filter((c) => c.id !== courseId).slice(0, RELATED_COUNT),
    enabled: Boolean(categoryId),
    staleTime: 5 * 60_000,
  });
  const plan = useCoursePlanAccess(found);
  return { course, found, curriculum, paths, enrolled, owned, cart, wishlist, progress, last, instructorCourses, related, plan };
}
