import { useEffect, useState } from "react";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import type { StudyPlanPreview, UpsertStudyPlan } from "@/shared/types/study-plan";

/** The server takes 15 to 120; the learning profile offers the same steps. */
export const MINUTE_CHOICES = [15, 30, 45, 60, 90, 120] as const;

export function isPlanValid(value: UpsertStudyPlan) {
  return value.freeDays.length > 0 && (value.source === "PATH" || (value.courseIds?.length ?? 0) > 0);
}

/** Live finish-date estimate for unsaved settings, 300ms after the last change. */
export function usePlanPreview(value: UpsertStudyPlan, enabled: boolean) {
  const [result, setResult] = useState<{ id: string; data: StudyPlanPreview | null } | null>(null);
  const id = JSON.stringify(value);
  const usable = enabled && isPlanValid(value);

  useEffect(() => {
    if (!usable) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      StudyPlanApi.preview(JSON.parse(id) as UpsertStudyPlan, { signal: controller.signal })
        .then((res) => setResult({ id, data: res.data ?? null }))
        .catch(() => { if (!controller.signal.aborted) setResult({ id, data: null }); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [id, usable]);

  return { preview: usable && result ? result.data : null, pending: usable && result?.id !== id };
}
