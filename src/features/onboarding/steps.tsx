import { Award, Briefcase, Check, ChevronDown, ChevronUp, Eye, Heart, Languages, Layers, Rocket, Sprout, TrendingUp, UserRound, type LucideIcon } from "lucide-react-native";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Group, OptionTile, TextField } from "@/features/profile/fields";
import { env } from "@/shared/config/env";
import type { LearningProfileAnswers } from "@/shared/types";
import { Button, colors, Skeleton, Text, Chip, Notice } from "@/shared/ui";
import { GOALS, LANGUAGES, LEVELS, MINUTES, useAgreement, useOnboardingTopics, type DraftErrors, type ProfileDraft } from "./data";

export type QuestionKey = "goal" | "level" | "minutesPerDay" | "contentLanguage";
/** The goal step's four questions, one screen each; with the name and the topics, six screens. */
export const QUESTIONS: QuestionKey[] = ["goal", "level", "minutesPerDay", "contentLanguage"];
export const LABELS: Record<QuestionKey, "goal" | "level" | "minutes" | "language"> = { goal: "goal", level: "level", minutesPerDay: "minutes", contentLanguage: "language" };

const GOAL_ICONS: Record<(typeof GOALS)[number], LucideIcon> = { CAREER_START: Briefcase, SKILL_UP: TrendingUp, CERTIFICATE: Award, PERSONAL: Heart };
const LEVEL_ICONS: Record<(typeof LEVELS)[number], LucideIcon> = { BEGINNER: Sprout, BASIC: Layers, ADVANCED: Rocket };

/** Tên: the name, with gender, phone and a short bio folded away (they are optional). */
export function NameStep({ draft, errors, onChange }: { draft: ProfileDraft; errors: DraftErrors; onChange: (patch: Partial<ProfileDraft>) => void }) {
  const { t } = useTranslation("onboarding");
  const [more, setMore] = useState(Boolean(draft.phone || draft.bio || draft.gender));
  // a phone error opens the fold, so the message is never hidden
  const open = more || Boolean(errors.phone);
  return (
    <View className="gap-5">
      <TextField
        large
        required
        label={t("profile.name")}
        value={draft.name}
        onChangeText={(name) => onChange({ name })}
        placeholder={t("profile.namePlaceholder")}
        autoComplete="name"
        textContentType="name"
        error={errors.name ? t("profile.nameError") : undefined}
      />
      <View className="rounded-lg bg-soft">
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setMore(!open)} className="min-h-12 flex-row items-center gap-2 px-4">
          <UserRound size={16} color={colors.brand} />
          <Text className="flex-1 font-sans-semibold text-sm">
            {t("v2.a.more")} <Text className="text-sm text-fg-subtle">· {t("profile.optional")}</Text>
          </Text>
          {open ? <ChevronUp size={16} color={colors.fgMuted} /> : <ChevronDown size={16} color={colors.fgMuted} />}
        </Pressable>
        {open ? (
          <View className="gap-4 px-4 pb-4 pt-1">
            <Group title={t("profile.gender")}>
              <View className="flex-row gap-2">
                {(["MALE", "FEMALE"] as const).map((value) => (
                  <Chip key={value} label={value === "MALE" ? t("profile.male") : t("profile.female")} selected={draft.gender === value} onPress={() => onChange({ gender: draft.gender === value ? null : value })} />
                ))}
              </View>
            </Group>
            <TextField label={t("profile.phone")} value={draft.phone} onChangeText={(phone) => onChange({ phone })} placeholder={t("profile.phonePlaceholder")} keyboardType="phone-pad" autoComplete="tel" error={errors.phone ? t("profile.phoneError") : undefined} />
            <TextField label={t("profile.bio")} value={draft.bio} onChangeText={(bio) => onChange({ bio })} placeholder={t("profile.bioPlaceholder")} multiline maxLength={2000} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** One goal question as option tiles, with the preview of what the picked answer changes (goal only). */
export function QuestionStep({ keyName, answers, onChange }: { keyName: QuestionKey; answers: LearningProfileAnswers; onChange: (answers: LearningProfileAnswers) => void }) {
  const { t } = useTranslation("onboarding");
  const { t: tp } = useTranslation("profile");
  const pick = (patch: LearningProfileAnswers) => onChange({ ...answers, ...patch });
  return (
    <View className="gap-3">
      {keyName === "goal"
        ? GOALS.map((value) => <OptionTile key={value} icon={GOAL_ICONS[value]} label={tp(`learning.goal.${value}`)} description={t(`v2.desc.goal.${value}`)} selected={answers.goal === value} onPress={() => pick({ goal: value })} />)
        : null}
      {keyName === "level"
        ? LEVELS.map((value) => <OptionTile key={value} icon={LEVEL_ICONS[value]} label={tp(`learning.level.${value}`)} description={t(`v2.desc.level.${value}`)} selected={answers.level === value} onPress={() => pick({ level: value })} />)
        : null}
      {keyName === "minutesPerDay" ? (
        <View className="flex-row flex-wrap gap-3">
          {MINUTES.map((value) => (
            <View key={value} className="w-[48%] grow">
              <OptionTile big={String(value)} label={t("v2.minutesUnit")} description={t(`v2.desc.minutes.${value}`)} selected={answers.minutesPerDay === value} onPress={() => pick({ minutesPerDay: value })} />
            </View>
          ))}
        </View>
      ) : null}
      {keyName === "contentLanguage"
        ? LANGUAGES.map((value) => <OptionTile key={value} icon={Languages} label={tp(`learning.language.${value}`)} description={t(`v2.desc.language.${value}`)} selected={answers.contentLanguage === value} onPress={() => pick({ contentLanguage: value })} />)
        : null}
      {keyName === "goal" && answers.goal ? <GoalPreview goal={answers.goal} /> : null}
    </View>
  );
}

/** "Xem trước": the three stages the suggested path follows for the picked goal. */
function GoalPreview({ goal }: { goal: (typeof GOALS)[number] }) {
  const { t } = useTranslation("onboarding");
  const stages = t(`v2.sim.goal.${goal}`, { returnObjects: true }) as unknown as string[];
  return (
    <View className="mt-1 gap-3 rounded-xl bg-soft p-4">
      <View className="flex-row items-center gap-2">
        <Eye size={16} color={colors.fgMuted} />
        <Text className="font-sans-bold text-xs uppercase tracking-wider text-fg-muted">{t("v2.sim.label")}</Text>
      </View>
      <View className="flex-row">
        {Array.isArray(stages)
          ? stages.map((label, k) => (
              <View key={label} className="flex-1 items-center gap-1.5">
                <View className="size-8 items-center justify-center rounded-full bg-brand">
                  <Text className="font-sans-bold text-sm text-on-brand">{k + 1}</Text>
                </View>
                <Text className="text-center font-sans-semibold text-sm">{label}</Text>
              </View>
            ))
          : null}
      </View>
      <Text className="font-sans text-sm text-fg-muted">{t("v2.sim.goalCaption")}</Text>
    </View>
  );
}

/** Chủ đề: topic tiles with their course counts, then the agreement to the published Terms and Privacy policy. */
export function TopicsStep({
  topics,
  topicIds,
  onToggle,
  agreement,
  agreed,
  onAgree,
  failed,
}: {
  topics: ReturnType<typeof useOnboardingTopics>;
  topicIds: string[];
  onToggle: (id: string) => void;
  agreement: ReturnType<typeof useAgreement>;
  agreed: boolean;
  onAgree: (agreed: boolean) => void;
  failed: boolean;
}) {
  const { t } = useTranslation("onboarding");
  const list = topics.data ?? [];
  return (
    <View className="gap-4">
      {topics.isPending ? (
        <View className="flex-row flex-wrap gap-3">
          {Array.from({ length: 6 }, (_, k) => (
            <Skeleton key={k} className="h-24 w-[48%] grow rounded-xl" />
          ))}
        </View>
      ) : topics.isError ? (
        <Notice variant="row" tone="bad" action={<Button variant="link" label={t("interests.retry")} onPress={() => void topics.refetch()} />}>{t("interests.error")}</Notice>
      ) : list.length === 0 ? (
        <Notice variant="row" tone="info">{t("interests.empty")}</Notice>
      ) : (
        <View accessibilityLabel={t("interests.groupLabel")} className="flex-row flex-wrap gap-3">
          {list.map((topic) => {
            const on = topicIds.includes(topic.id);
            return (
              <Pressable
                key={topic.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => onToggle(topic.id)}
                className={`min-h-24 w-[48%] grow justify-between gap-3 rounded-xl p-4 ${on ? "border-2 border-brand bg-brand-subtle" : "border border-line bg-surface active:bg-soft"}`}
              >
                <Text className="pr-7 font-sans-semibold leading-snug">{topic.name}</Text>
                <Text className="font-sans text-sm text-fg-muted">{t("v2.courses", { count: topic.courseCount })}</Text>
                <View className={`absolute right-3 top-3 size-6 items-center justify-center rounded-full ${on ? "bg-brand" : "bg-soft"}`}>{on ? <Check size={14} color={colors.white} strokeWidth={3} /> : null}</View>
              </Pressable>
            );
          })}
        </View>
      )}
      {agreement.required ? <Agree agreement={agreement} agreed={agreed} onAgree={onAgree} /> : null}
      {failed ? <Notice variant="row" tone="bad">{t("interests.submitError")}</Notice> : null}
    </View>
  );
}

function Agree({ agreement, agreed, onAgree }: { agreement: ReturnType<typeof useAgreement>; agreed: boolean; onAgree: (agreed: boolean) => void }) {
  const { t } = useTranslation("onboarding");
  const open = (slug?: string) => slug && void WebBrowser.openBrowserAsync(`${env.webUrl}/policies/${slug}`);
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} onPress={() => onAgree(!agreed)} className="min-h-12 flex-row items-start gap-3">
      <View className={`mt-0.5 size-5 items-center justify-center rounded-full border ${agreed ? "border-brand bg-brand" : "border-line-strong bg-surface"}`}>{agreed ? <Check size={12} color={colors.white} strokeWidth={3} /> : null}</View>
      <Text className="font-sans flex-1 text-sm text-fg-muted">
        {t("agreement.before")}{" "}
        <Text onPress={() => open(agreement.terms?.slug)} className="font-sans-semibold text-sm text-brand underline">
          {t("agreement.terms")}
        </Text>{" "}
        {t("agreement.and")}{" "}
        <Text onPress={() => open(agreement.privacy?.slug)} className="font-sans-semibold text-sm text-brand underline">
          {t("agreement.privacy")}
        </Text>{" "}
        {t("agreement.after")}
      </Text>
    </Pressable>
  );
}
