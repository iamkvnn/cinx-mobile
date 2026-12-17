import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { CircleCheck, Clock, Layers, Loader, Pencil, ShoppingCart, Sparkles, type LucideIcon } from "lucide-react-native";
import { Pressable, TextInput, View } from "react-native";
import { Button, colors, Text } from "@/shared/ui";
import type { DraftActions } from "./use-draft-actions";
import type { DraftData } from "./draft-data";

function Kpi({ icon: L, label }: { icon: LucideIcon; label: string }) {
  return (
    <View className="h-8 flex-row items-center gap-1.5 rounded-[11px] border border-line bg-surface px-3">
      <L size={14} color={colors.brand} />
      <Text className="font-sans-extrabold text-[12.5px]">{label}</Text>
    </View>
  );
}

/** The draft's top: its title (editable while pending), the figures, the save state, and the status panels (created, expired, failed). */
export function DraftHeader({ data, actions, onAskAi }: { data: DraftData; actions: DraftActions; onAskAi: () => void }) {
  const { t } = useTranslation("paths");
  const { t: tm } = useTranslation("mAssistant");
  const router = useRouter();
  const { payload, action, editable, edit, stages, minutes, toBuy } = data;
  const { title, setTitle, rename, saving, problem, committing, refresh } = actions;
  if (!payload) return null;
  return (
    <View className="gap-3 pb-1">
      <View className="gap-1">
        {editable ? (
          <View className="flex-row items-center gap-2">
            <TextInput
              value={title ?? payload.title}
              onChangeText={setTitle}
              onBlur={rename}
              onSubmitEditing={rename}
              returnKeyType="done"
              maxLength={120}
              placeholder={tm("paths.titlePlaceholder")}
              placeholderTextColor={colors.fgSubtle}
              accessibilityLabel={t("ws.rename")}
              className="min-h-11 flex-1 rounded-xl border border-line-strong bg-surface px-2 font-sans-extrabold text-2xl tracking-tight text-fg"
            />
            <Pencil size={16} color={colors.fgSubtle} />
          </View>
        ) : (
          <Text className="font-sans-extrabold text-2xl leading-8 tracking-tight">
            {payload.title || t("ws.untitled")}
          </Text>
        )}
        {payload.description ? (
          <Text className="font-sans-semibold text-[13px] text-fg-muted">
            {payload.description}
          </Text>
        ) : null}
        {payload.items.length ? null : (
          <Text className="font-sans-semibold text-[13px] text-fg-muted">
            {t("ws.emptyHint")}
          </Text>
        )}
      </View>
      {payload.items.length ? (
        <View className="flex-row flex-wrap items-center gap-2">
          <Kpi
            icon={Layers}
            label={t("ws.kpis.lessons", {
              lessons: payload.items.length,
              stages: stages.length,
            })}
          />
          <Kpi
            icon={Clock}
            label={t("ws.kpis.hours", {
              hours: Math.max(1, Math.round(minutes / 60)),
            })}
          />
          {toBuy > 0 ? (
            <Kpi
              icon={ShoppingCart}
              label={t("ws.kpis.buy", { count: toBuy })}
            />
          ) : null}
          <View className="flex-row items-center gap-1.5">
            {saving ? (
              <Loader size={14} color={colors.brand} />
            ) : (
              <CircleCheck size={14} color={colors.okStrong} />
            )}
            <Text
              className={`font-sans-bold text-xs ${saving ? "text-brand" : "text-ok-strong"}`}
            >
              {saving
                ? t("ws.sync.saving")
                : t("ws.sync.saved", { version: action?.version })}
            </Text>
          </View>
        </View>
      ) : null}
      {editable ? (
        <Button
          variant="soft"
          icon={Sparkles}
          label={tm("paths.askAi")}
          onPress={onAskAi}
        />
      ) : null}
      {problem ? (
        <Text className="font-sans-semibold text-sm text-bad">{problem}</Text>
      ) : null}
      {action?.status === "EXECUTED" ? (
        <View className="gap-2 rounded-xl border border-ok bg-ok-subtle p-3.5">
          <Text className="font-sans-bold text-sm text-ok-strong">
            {t(edit ? "toast.updated" : "toast.created")}
          </Text>
          {typeof action.result?.learningPathId === "string" ? (
            <Button
              variant="tactile"
              label={tm("paths.openPath")}
              onPress={() =>
                router.replace(
                  `/paths/${String(action.result?.learningPathId)}`,
                )
              }
            />
          ) : null}
        </View>
      ) : null}
      {action?.status === "EXPIRED" ? (
        <View className="flex-row items-center gap-2.5 rounded-2xl border border-warn bg-warn-subtle p-3.5">
          <Clock size={16} color={colors.warn} />
          <View className="min-w-0 flex-1">
            <Text className="font-sans-extrabold text-[12.5px]">
              {t("ws.commit.expiredTitle")}
            </Text>
            <Text className="font-sans-semibold text-[12.5px] text-fg-muted">
              {t("ws.commit.expiredText")}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={committing}
            onPress={() => void refresh(action)}
            className="h-8 justify-center rounded-[10px] bg-ink px-3"
          >
            <Text className="font-sans-extrabold text-xs text-white">
              {t("ws.commit.refresh")}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {action &&
      (action.status === "FAILED" || action.status === "REJECTED") ? (
        <Text className="font-sans text-sm text-fg-muted">
          {t("ws.commit.failedText")}
        </Text>
      ) : null}
    </View>
  );
}
