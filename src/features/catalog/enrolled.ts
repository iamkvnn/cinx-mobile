import { useQuery } from "@tanstack/react-query";
import { EnrollmentApi } from "@/shared/api/endpoints/enrollment-api";
import { courseKeys } from "@/shared/query/keys";

/** The ids of the courses I own: the card and the course page both read it. */
export function useEnrolledIds(enabled = true) {
  return useQuery({
    queryKey: courseKeys.enrolledIds,
    queryFn: async () => new Set(((await EnrollmentApi.getEnrollments()).data ?? []).map((e) => e.courseId)),
    enabled,
    retry: false,
  });
}
