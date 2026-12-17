import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { UpsertStudyPlan } from "@/shared/types/study-plan";
import { Text } from "@/shared/ui";
import { MINUTE_CHOICES } from "../plan";

interface PlanFieldsProps {
  value: UpsertStudyPlan;
  onChange: (value: UpsertStudyPlan) => void;
  /** The active personal path; PATH is unavailable without one. */
  pathTitle?: string | null;
  courses: { id: string; title: string }[];
}

function Label({ children }: { children: string }) {
  return <Text className="font-sans-bold text-xs tracking-wider text-fg-subtle">{children}</Text>;
}

/** Source, free days and minutes per day: shared by the first-time setup card and the settings sheet. */
export function PlanFields({ value, onChange, pathTitle, courses }: PlanFieldsProps) {
  const { t } = useTranslation("week");
  const short = t("week.days", { returnObjects: true }) as string[];
  const set = (patch: Partial<UpsertStudyPlan>) => onChange({ ...value, ...patch });
  const picked = value.courseIds ?? [];

  const source = (key: "PATH" | "COURSES", title: string, meta: string, disabled = false) => {
    const on = value.source === key;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: on, disabled }}
        disabled={disabled}
        onPress={() => set({ source: key })}
        className={`min-h-14 flex-row items-center gap-3 rounded-lg border-2 px-3 py-2.5 ${on ? "border-brand bg-brand-subtle" : "border-line bg-surface"} ${disabled ? "opacity-50" : ""}`}
      >
        <View className={`size-5 items-center justify-center rounded-full border-2 ${on ? "border-brand" : "border-line-strong"}`}>
          {on ? <View className="size-2.5 rounded-full bg-brand" /> : null}
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="font-sans-semibold text-sm">{title}</Text>
          <Text className="font-sans text-xs text-fg-subtle">{meta}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View className="gap-5">
      <View className="gap-2">
        <Label>{t("setup.source")}</Label>
        {source("PATH", pathTitle ? t("setup.sourcePath", { path: pathTitle }) : t("setup.sourceNoPath"), t("setup.sourcePathMeta"), !pathTitle)}
        {source("COURSES", t("setup.sourceCourses"), t("setup.sourceCoursesMeta", { n: courses.length }), courses.length === 0)}
      </View>

      {value.source === "COURSES" ? (
        <View className="gap-2">
          <Text className="font-sans text-sm text-fg-muted">{t("setup.pickCourses")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {courses.map((course) => {
              const order = picked.indexOf(course.id);
              const on = order >= 0;
              return (
                <Pressable
                  key={course.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => set({ courseIds: on ? picked.filter((id) => id !== course.id) : [...picked, course.id].slice(0, 12) })}
                  className={`min-h-11 max-w-full flex-row items-center gap-2 rounded-md px-3 ${on ? "bg-brand-subtle" : "bg-soft"}`}
                >
                  {on ? (
                    <View className="size-5 items-center justify-center rounded-full bg-brand">
                      <Text className="font-sans-bold text-[11px] text-on-brand">{order + 1}</Text>
                    </View>
                  ) : null}
                  <Text numberOfLines={1} className={`shrink font-sans-semibold text-sm ${on ? "text-brand" : "text-fg-muted"}`}>{course.title}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View className="gap-2">
        <Label>{t("setup.freeDays")}</Label>
        <View className="flex-row gap-1.5">
          {short.map((label, index) => {
            const iso = index + 1;
            const on = value.freeDays.includes(iso);
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => set({ freeDays: on ? value.freeDays.filter((d) => d !== iso) : [...value.freeDays, iso].sort() })}
                className={`h-11 flex-1 items-center justify-center rounded-md ${on ? "bg-brand" : "bg-soft"}`}
              >
                <Text className={`font-sans-bold text-sm ${on ? "text-on-brand" : "text-fg-muted"}`}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="gap-2">
        <Label>{t("setup.perDay")}</Label>
        <View className="flex-row flex-wrap gap-2">
          {MINUTE_CHOICES.map((m) => {
            const on = value.minutesPerDay === m;
            return (
              <Pressable
                key={m}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => set({ minutesPerDay: m })}
                className={`h-11 items-center justify-center rounded-md px-4 ${on ? "bg-brand" : "bg-soft"}`}
              >
                <Text className={`font-sans-bold text-sm ${on ? "text-on-brand" : "text-fg-muted"}`}>{t("setup.minutes", { m })}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
