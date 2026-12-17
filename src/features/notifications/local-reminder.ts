import * as Notifications from "expo-notifications";
import i18n from "@/shared/i18n";
import { CHANNEL_ID, ensureChannel, ensurePermission } from "./push";

const REMINDER_ID = "study-reminder";

/**
 * A daily local reminder at `hour` (device time), for devices the server's push does not reach (iOS, Expo Go).
 * `enabled` false cancels it.
 */
export async function syncLocalStudyReminder(enabled: boolean, hour: number) {
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => undefined);
  if (!enabled) return;
  await ensureChannel();
  if (!(await ensurePermission())) return;
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: i18n.t("mEngage:reminder.title"), body: i18n.t("mEngage:reminder.body"), data: { type: "STUDY_REMINDER", actionUrl: "/week" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: CHANNEL_ID },
  });
}
