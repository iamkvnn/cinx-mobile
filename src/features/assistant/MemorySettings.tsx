import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, ScrollView, TextInput, View } from "react-native";
import { selectUserId, useAuthStore } from "@/features/auth";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { Button, ListSkeleton, Text } from "@/shared/ui";
import { assistantKeys } from "./queries";

export function MemorySettings({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation("profile");
  const { t: chat } = useTranslation("assistant");
  const user = useAuthStore(selectUserId);
  const client = useQueryClient();
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const key = [...assistantKeys.memories, user];
  const consent = useQuery({ queryKey: [...key, "consent"], queryFn: ({ signal }) => AssistantApi.memoryConsent({ signal }) });
  const enabled = consent.data?.granted === true;
  const entries = useQuery({ queryKey: [...key, "entries"], queryFn: ({ signal }) => AssistantApi.memories({ signal }), enabled });
  const change = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: async () => {
      setEdit(null);
      await client.resetQueries({ queryKey: key });
    },
  });
  const busy = change.isPending;
  const confirm = (title: string, message: string, label: string, run: () => Promise<unknown>) =>
    Alert.alert(title, message, [
      { text: t("memory.keep"), style: "cancel" },
      { text: label, style: "destructive", onPress: () => change.mutate(run) },
    ]);
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 px-4 pb-6">
      <Button variant="secondary" size="sm" label={chat("agent.back")} onPress={onBack} className="self-start" />
      <Text className="font-sans-semibold text-base">{t("memory.consent")}</Text>
      {consent.isPending ? <ListSkeleton rows={2} /> : consent.isError ? (
        <Button label={t("memory.retry")} onPress={() => void consent.refetch()} />
      ) : (
        <>
          <Text>{enabled ? t("memory.consentOn") : t("memory.consentOff")}</Text>
          <Button variant="secondary" disabled={busy} label={enabled ? t("memory.turnOff") : t("memory.turnOn")}
            onPress={() => enabled
              ? confirm(t("memory.offTitle"), t("memory.offText"), t("memory.offConfirm"), AssistantApi.revokeMemoryConsent)
              : change.mutate(AssistantApi.grantMemoryConsent)} />
        </>
      )}
      {change.isError ? <Text className="text-bad-strong">{t("memory.failed")}</Text> : null}
      {enabled && !consent.isError ? entries.isPending ? <ListSkeleton rows={3} /> : entries.isError ? (
        <Button label={t("memory.retry")} onPress={() => void entries.refetch()} />
      ) : !entries.data.items.length ? <Text>{t("memory.emptyTitle")}</Text> : (
        <>
          {entries.data.items.map((item) => (
            <View key={item.id} className="gap-2 rounded-xl bg-soft p-3">
              {edit?.id === item.id ? (
                <>
                  <TextInput accessibilityLabel={t("memory.editLabel")} value={edit.text} multiline editable={!busy}
                    className="min-h-12 rounded-lg bg-surface p-2 text-fg" onChangeText={(text) => setEdit({ id: item.id, text })} />
                  <View className="flex-row gap-2">
                    <Button size="sm" disabled={busy || !edit.text.trim()} label={t("memory.saveEdit")}
                      onPress={() => change.mutate(() => AssistantApi.editMemory(item.id, { text: edit.text.trim() }))} />
                    <Button size="sm" variant="secondary" label={t("memory.cancel")} onPress={() => setEdit(null)} />
                  </View>
                </>
              ) : (
                <>
                  <Text>{item.text}</Text>
                  <View className="flex-row gap-2">
                    <Button size="sm" variant="secondary" disabled={busy} label={t("memory.edit")} onPress={() => setEdit(item)} />
                    <Button size="sm" variant="secondary" disabled={busy} label={t("memory.delete")}
                      onPress={() => confirm(t("memory.delete"), item.text, t("memory.delete"), () => AssistantApi.deleteMemory(item.id))} />
                  </View>
                </>
              )}
            </View>
          ))}
          <Button variant="secondary" disabled={busy} label={t("memory.clear")}
            onPress={() => confirm(t("memory.clearTitle"), t("memory.clearText"), t("memory.clearConfirm"), AssistantApi.deleteAllMemories)} />
        </>
      ) : null}
    </ScrollView>
  );
}
