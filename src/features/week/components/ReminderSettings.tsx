import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, ScrollView, Switch, View } from "react-native";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import type { StudyReminder } from "@/shared/types/study-plan";
import { colors, Icon, Text } from "@/shared/ui";

const KEY = ["learning", "study-reminder"] as const;
// 8:00 to 20:00; 21:00 to 08:00 are quiet hours
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8);

/** The daily study reminder's switch and hour, saved on change, apart from the plan's own save. */
export function ReminderSettings() {
  const { t } = useTranslation("week");
  const queryClient = useQueryClient();
  const reminder = useQuery({
    queryKey: KEY,
    queryFn: async ({ signal }) => (await StudyPlanApi.reminder({ signal })).data ?? { enabled: true, hour: 19 },
  });
  const save = useMutation({
    mutationFn: async (next: StudyReminder) => (await StudyPlanApi.saveReminder(next)).data,
    onMutate: (next) => queryClient.setQueryData(KEY, next),
    onError: () => {
      Alert.alert(t("reminder.failed"));
      void queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
  const value = reminder.data;
  if (!value) return null;

  return (
    <View className="gap-3 rounded-lg bg-soft p-4">
      <View className="flex-row items-center gap-2">
        <Icon name="notifications-outline" size={18} color={colors.brand} />
        <Text className="flex-1 font-sans-bold text-sm">{t("reminder.on")}</Text>
        <Switch
          accessibilityLabel={t("reminder.on")}
          value={value.enabled}
          disabled={save.isPending}
          trackColor={{ true: colors.brand }}
          onValueChange={(enabled) => save.mutate({ ...value, enabled })}
        />
      </View>
      <View className={`gap-2 ${value.enabled ? "" : "opacity-50"}`}>
        <Text className="font-sans text-sm text-fg-muted">{t("reminder.at")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {HOURS.map((h) => {
            const on = value.hour === h;
            return (
              <Pressable
                key={h}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, disabled: !value.enabled }}
                disabled={!value.enabled || save.isPending}
                onPress={() => save.mutate({ ...value, hour: h })}
                className={`h-11 min-w-16 items-center justify-center rounded-md px-3 ${on ? "bg-brand" : "bg-surface"}`}
              >
                <Text className={`font-sans-semibold text-sm ${on ? "text-on-brand" : "text-fg-muted"}`}>{`${String(h).padStart(2, "0")}:00`}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <Text className="font-sans text-xs text-fg-subtle">{t("reminder.note")}</Text>
    </View>
  );
}
