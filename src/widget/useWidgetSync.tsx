import { useEffect } from "react";
import { Platform } from "react-native";
import { requestWidgetUpdate } from "react-native-android-widget";

import { percentOf, pickHero } from "@/features/my-learning/data";
import type { MyCourse } from "@/shared/types/my-learning";
import { ContinueLearningWidget, WIDGET_NAME } from "./ContinueLearningWidget";
import { emptySnapshot, saveSnapshot, type WidgetSnapshot } from "./snapshot";

function snapshotOf(courses: MyCourse[], streak: number | null): WidgetSnapshot {
  const { course } = pickHero(courses);
  if (!course) return { ...emptySnapshot, streak };
  return {
    courseId: course.courseId,
    courseTitle: course.title,
    nextLessonTitle: course.next?.lessonTitle ?? "",
    percent: percentOf(course),
    streak,
  };
}

/** Saves what the Android widget shows whenever the course list or streak changes, then redraws it. */
export function useWidgetSync(courses: MyCourse[] | undefined, streak: number | null | undefined) {
  useEffect(() => {
    if (Platform.OS !== "android" || !courses) return;
    const snapshot = snapshotOf(courses, streak ?? null);
    void saveSnapshot(snapshot)
      .then(() =>
        requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <ContinueLearningWidget snapshot={snapshot} /> }),
      )
      .catch(() => {});
  }, [courses, streak]);
}
