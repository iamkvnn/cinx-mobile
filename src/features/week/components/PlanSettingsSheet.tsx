import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, ScrollView, View } from "react-native";
import type { UpsertStudyPlan } from "@/shared/types/study-plan";
import { Button, colors, Icon, Sheet, Text } from "@/shared/ui";
import { daysBetween, fullDate } from "../dates";
import { isPlanValid, usePlanPreview } from "../plan";
import { PlanFields } from "./PlanFields";
import { ReminderSettings } from "./ReminderSettings";

interface Props {
  open: boolean;
  initial: UpsertStudyPlan;
  currentFinish: string;
  pathTitle?: string | null;
  courses: { id: string; title: string }[];
  saving: boolean;
  onClose: () => void;
  onSave: (value: UpsertStudyPlan) => void;
}

/** "Ngày rảnh & thời lượng" in a bottom sheet, with the live finish-date estimate; closing with edits asks first. The parent keys it by the saved plan. */
export function PlanSettingsSheet({ open, initial, currentFinish, pathTitle, courses, saving, onClose, onSave }: Props) {
  const { t } = useTranslation("week");
  const [value, setValue] = useState<UpsertStudyPlan>(initial);
  const { preview, pending } = usePlanPreview(value, open);
  const dirty = JSON.stringify(value) !== JSON.stringify(initial);

  function requestClose() {
    if (!dirty) return onClose();
    Alert.alert(t("dialog.discardTitle"), t("dialog.discardText"), [
      { text: t("dialog.cancel"), style: "cancel" },
      { text: t("dialog.discard"), style: "destructive", onPress: () => { setValue(initial); onClose(); } },
    ]);
  }

  const shift = preview ? daysBetween(currentFinish, preview.finishDate) : 0;

  return (
    <Sheet open={open} onClose={requestClose} title={t("dialog.title")}>
      <ScrollView contentContainerClassName="gap-5 p-4" keyboardShouldPersistTaps="handled">
        <PlanFields value={value} onChange={setValue} pathTitle={pathTitle} courses={courses} />
        <View className="flex-row items-center gap-3 rounded-lg bg-pop-subtle px-4 py-3">
          <Icon name="flag" size={22} color={colors.fg} />
          {preview ? (
            <View className={`flex-1 ${pending ? "opacity-60" : ""}`}>
              <Text className="font-sans-bold text-base text-on-pop">{t("dialog.estimate", { date: fullDate(preview.finishDate) })}</Text>
              <Text className="font-sans text-xs text-on-pop">{shift < 0 ? t("dialog.earlier", { n: -shift }) : shift > 0 ? t("dialog.later", { n: shift }) : t("dialog.same")}</Text>
            </View>
          ) : (
            <Text className="flex-1 font-sans-semibold text-sm text-on-pop">{value.freeDays.length === 0 ? t("setup.needDay") : !isPlanValid(value) ? t("setup.needCourse") : "…"}</Text>
          )}
        </View>
        <Text className="font-sans text-sm text-fg-muted">{t("dialog.note")}</Text>
        <ReminderSettings />
        <View className="flex-row gap-3">
          <Button className="flex-1" variant="secondary" label={t("dialog.cancel")} onPress={requestClose} />
          <Button className="flex-1" label={t("dialog.save")} loading={saving} disabled={!isPlanValid(value) || !dirty} onPress={() => onSave(value)} />
        </View>
      </ScrollView>
    </Sheet>
  );
}
