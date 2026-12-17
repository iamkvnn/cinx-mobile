import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { Bell, Clock } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { syncLocalStudyReminder } from "@/features/notifications/local-reminder";
import { ensureChannel, ensurePermission } from "@/features/notifications/push";
import { usePushState } from "@/features/notifications/push-state";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import type { StudyReminder } from "@/shared/types/study-plan";
import { ListGroup, Text } from "@/shared/ui";
import { ChoiceSheet, Row, SwitchRow } from "./rows";

const KEY = ["learning", "study-reminder"] as const;
// 8:00 to 20:00; 21:00 to 08:00 are quiet hours
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8);
const label = (h: number) => `${String(h).padStart(2, "0")}:00`;

/**
 * "Nhắc học": the daily reminder's switch and hour, saved on change (the same preference the week page edits). The
 * server sends it as a push to Android devices; on a device its push does not reach, a daily local notification
 * stands in. The notification permission is asked when the switch goes on, never when the screen opens.
 */
export function StudyReminderCard() {
  const { t } = useTranslation("week");
  const { t: ta } = useTranslation("mApp");
  const queryClient = useQueryClient();
  const [picking, setPicking] = useState(false);
  const pushed = usePushState((s) => s.registered);
  const reminder = useQuery({
    queryKey: KEY,
    queryFn: async ({ signal }) => (await StudyPlanApi.reminder({ signal })).data ?? { enabled: true, hour: 19 },
  });
  const save = useMutation({
    mutationFn: async (next: StudyReminder) => (await StudyPlanApi.saveReminder(next)).data,
    onMutate: (next) => queryClient.setQueryData(KEY, next),
    onError: () => void queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const value = reminder.data;

  useEffect(() => {
    if (!value) return;
    const local = value.enabled && !pushed;
    (async () => {
      // opening the screen only keeps an existing permission in sync; asking is the switch's job
      if (local && !(await Notifications.getPermissionsAsync()).granted) return;
      await syncLocalStudyReminder(local, value.hour);
    })().catch((error) => console.warn("local reminder not scheduled", error));
  }, [value, pushed]);

  async function toggle(enabled: boolean) {
    if (!value) return;
    if (enabled) {
      await ensureChannel().catch(() => undefined);
      await ensurePermission().catch(() => false);
    }
    save.mutate({ ...value, enabled });
  }

  if (!value) return null;
  return (
    <View className="gap-2">
      <ListGroup title={ta("profile.display.reminderGroup")} footer={t("reminder.note")}>
        <SwitchRow icon={Bell} label={t("reminder.on")} value={value.enabled} disabled={save.isPending} onChange={(enabled) => void toggle(enabled)} />
        {value.enabled ? <Row icon={Clock} label={ta("profile.display.reminderTime")} detail={label(value.hour)} onPress={() => setPicking(true)} /> : null}
      </ListGroup>
      {save.isError ? (
        <Text accessibilityRole="alert" className="px-4 text-sm font-sans-semibold text-bad-strong">
          {t("reminder.failed")}
        </Text>
      ) : null}
      <ChoiceSheet
        open={picking}
        onClose={() => setPicking(false)}
        title={ta("profile.display.reminderTime")}
        options={HOURS.map((h) => ({ value: h, label: label(h) }))}
        value={value.hour}
        onPick={(hour) => {
          save.mutate({ ...value, hour });
          setPicking(false);
        }}
      />
    </View>
  );
}
