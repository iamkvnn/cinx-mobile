import * as SecureStore from "expo-secure-store";

const KEY = "widget.continueLearning";

/** What the widget draws; the app writes it, the headless widget task reads it. */
export interface WidgetSnapshot {
  courseId: string | null;
  courseTitle: string;
  nextLessonTitle: string;
  percent: number;
  streak: number | null;
}

export const emptySnapshot: WidgetSnapshot = { courseId: null, courseTitle: "", nextLessonTitle: "", percent: 0, streak: null };

export async function saveSnapshot(snapshot: WidgetSnapshot) {
  await SecureStore.setItemAsync(KEY, JSON.stringify(snapshot));
}

export async function loadSnapshot(): Promise<WidgetSnapshot> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? { ...emptySnapshot, ...(JSON.parse(raw) as Partial<WidgetSnapshot>) } : emptySnapshot;
  } catch {
    return emptySnapshot;
  }
}
