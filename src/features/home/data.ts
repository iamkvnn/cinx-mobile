import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import type { StudyPlan } from "@/shared/types";

export type HomeLight = "dawn" | "day" | "golden" | "dusk" | "night";
export type HomeGreeting = "night" | "dawn" | "day" | "noon" | "golden" | "dusk";

/** The landing's five lights by the clock: the still to draw and the greeting key (`learnerHome:sky.*`). */
export function skyAt(hour: number): { light: HomeLight; greeting: HomeGreeting } {
  if (hour < 5 || hour >= 19) return { light: "night", greeting: "night" };
  if (hour < 6) return { light: "dawn", greeting: "dawn" };
  if (hour < 11) return { light: "day", greeting: "day" };
  if (hour < 15.5) return { light: "day", greeting: "noon" };
  if (hour < 17.5) return { light: "golden", greeting: "golden" };
  return { light: "dusk", greeting: "dusk" };
}

/** The device clock, refreshed each minute. */
export function useSky() {
  const read = () => {
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    return { ...skyAt(hour), time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` };
  };
  const [sky, setSky] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setSky(read()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return sky;
}

/** A catalog shelf: the newest courses, eight of them. */
export function useNewCourses() {
  return useQuery({
    queryKey: ["home", "shelf", "new"],
    queryFn: async ({ signal }) => (await CourseApi.getAllCourses({ page: 1, size: 8, sort: JSON.stringify({ createdAt: "DESC" }) }, { signal })).data ?? [],
    staleTime: 5 * 60_000,
  });
}

export function todayOf(plan: StudyPlan | null | undefined) {
  return plan?.week.days.find((day) => day.date === plan.today);
}
