import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { UserApi } from "@/shared/api/endpoints/user-api";
import type { UpsertStudyPlan } from "@/shared/types/study-plan";
import { Button, colors, Icon, Text } from "@/shared/ui";
import { fullDate } from "../dates";
import { isPlanValid, usePlanPreview } from "../plan";
import { PlanFields } from "./PlanFields";

interface Props {
  pathTitle?: string | null;
  courses: { id: string; title: string }[];
  saving: boolean;
  onCreate: (value: UpsertStudyPlan) => void;
}

/** First-time setup: the same fields as the settings sheet, inside the page. */
export function PlanSetupCard({ pathTitle, courses, saving, onCreate }: Props) {
  const { t } = useTranslation("week");
  const [draft, setDraft] = useState<UpsertStudyPlan>(() => ({
    source: pathTitle ? "PATH" : "COURSES",
    courseIds: pathTitle ? [] : courses.slice(0, 3).map((c) => c.id),
    freeDays: [1, 2, 4, 5, 6],
    minutesPerDay: 30,
  }));
  // the learner's own daily time from their learning profile, until they pick another
  const profile = useQuery({ queryKey: ["profiles", "me", "learning"], queryFn: async () => (await UserApi.learningProfile()).data ?? null, retry: false });
  const [picked, setPicked] = useState(false);
  const profileMinutes = profile.data?.minutesPerDay ?? null;
  const value = !picked && profileMinutes ? { ...draft, minutesPerDay: profileMinutes } : draft;
  const setValue = (next: UpsertStudyPlan) => {
    if (next.minutesPerDay !== value.minutesPerDay) setPicked(true);
    setDraft(next);
  };
  const { preview, pending } = usePlanPreview(value, true);
  const valid = isPlanValid(value);

  return (
    <View className="gap-4 rounded-xl bg-surface p-5">
      <View className="gap-1">
        <Text className="font-sans-extrabold text-xl">{t("setup.title")}</Text>
        <Text className="font-sans text-sm text-fg-muted">{t("setup.text")}</Text>
      </View>
      <PlanFields value={value} onChange={setValue} pathTitle={pathTitle} courses={courses} />
      <View className="flex-row items-center gap-3 rounded-lg bg-pop-subtle px-4 py-3">
        <Icon name="flag" size={22} color={colors.fg} />
        <View className={`flex-1 ${pending ? "opacity-60" : ""}`}>
          {preview && preview.remainingLessons === 0 ? (
            <Text className="font-sans-bold text-base text-on-pop">{t("setup.allDone")}</Text>
          ) : preview ? (
            <>
              <Text className="font-sans-bold text-base text-on-pop">{t("setup.estimate", { date: fullDate(preview.finishDate) })}</Text>
              <Text className="font-sans text-xs text-on-pop">{t("setup.estimateMeta", { h: Math.max(1, Math.round(preview.remainingMinutes / 60)), d: value.freeDays.length, m: value.minutesPerDay })}</Text>
            </>
          ) : (
            <Text className="font-sans-semibold text-sm text-on-pop">{value.freeDays.length === 0 ? t("setup.needDay") : !valid ? t("setup.needCourse") : "…"}</Text>
          )}
        </View>
      </View>
      <Button label={t("setup.create")} disabled={!valid} loading={saving} onPress={() => onCreate(value)} />
    </View>
  );
}
