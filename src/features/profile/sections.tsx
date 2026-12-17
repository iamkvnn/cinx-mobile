import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlignLeft, Globe, Languages, Lock, Mail, Phone, RefreshCw, Signal, Sparkles, Tags, Target, Timer, User, Users, WifiOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, ScrollView, View } from "react-native";
import { currentProfileKey, logout } from "@/features/auth";
import { Gradient } from "@/features/catalog/ink";
import { useOnboardingTopics } from "@/features/onboarding/data";
import { UserApi } from "@/shared/api/endpoints/user-api";
import { setLanguage, type Language } from "@/shared/i18n";
import type { LearningProfile, LearningProfileAnswers, LearningProfileRequest, UserDto } from "@/shared/types";
import { Button, colors, EmptyState, ListGroup, Sheet, Skeleton, Text, Chip } from "@/shared/ui";
import { AvatarEditor } from "./AvatarEditor";
import { EditProfileSheet, useProfileSave, type EditableField } from "./EditProfileSheet";
import { ChoiceSheet, Row, SwitchRow } from "./rows";
import { StudyReminderCard } from "./StudyReminderCard";

/** Hồ sơ cá nhân: the photo and name on a header, then the fields as rows that open an edit sheet. */
export function ProfileForm({ user }: { user: UserDto }) {
  const { t, i18n } = useTranslation("profile");
  const { t: ta } = useTranslation("mApp");
  const [edit, setEdit] = useState<EditableField | null>(null);
  // the field stays mounted while its sheet slides away, so the title does not flip
  const [last, setLast] = useState<EditableField>("name");
  const [choice, setChoice] = useState<"gender" | "language" | null>(null);
  const gender = useProfileSave(user, () => setChoice(null));
  const language: Language = i18n.language === "en" ? "en" : "vi";
  const notSet = ta("profile.notSet");
  const open = (field: EditableField) => {
    setLast(field);
    setEdit(field);
  };

  return (
    <>
      <View className="items-center gap-3 overflow-hidden rounded-xl px-4 py-6">
        <Gradient stops={[[0, colors.brandSubtle], [1, colors.surface]]} from={[0.1, 0]} to={[0.9, 1]} />
        <AvatarEditor user={user} />
        <Text numberOfLines={1} className="font-sans-extrabold text-xl tracking-tight">
          {user.name?.trim() || user.email}
        </Text>
      </View>

      <ListGroup title={t("v2.groups.about")}>
        <Row icon={User} label={t("form.name")} detail={user.name?.trim() || notSet} onPress={() => open("name")} />
        <Row icon={Users} label={t("form.gender")} detail={user.gender === "MALE" ? t("form.male") : user.gender === "FEMALE" ? t("form.female") : notSet} onPress={() => setChoice("gender")} />
        <Row icon={AlignLeft} label={t("form.bio")} detail={user.bio?.trim() || ta("profile.add")} onPress={() => open("bio")} />
      </ListGroup>

      <ListGroup title={t("v2.groups.contact")} footer={t("form.emailHint")}>
        <Row icon={Mail} label={t("form.email")} detail={user.email} chevron={false} trailing={<Lock size={15} color={colors.fgSubtle} />} />
        <Row icon={Phone} label={t("form.phone")} detail={user.phoneNumber?.trim() || notSet} onPress={() => open("phone")} />
      </ListGroup>

      <ListGroup title={t("v2.groups.device")}>
        <Row icon={Globe} label={t("form.language")} detail={language === "en" ? t("form.en") : t("form.vi")} onPress={() => setChoice("language")} />
      </ListGroup>

      {gender.isError ? (
        <Text accessibilityRole="alert" className="px-4 font-sans-semibold text-sm text-bad-strong">
          {t("form.saveFailed")}
        </Text>
      ) : null}

      <EditProfileSheet user={user} field={last} open={edit !== null} onClose={() => setEdit(null)} />
      <ChoiceSheet
        open={choice === "gender"}
        onClose={() => setChoice(null)}
        title={t("form.gender")}
        options={[{ value: "MALE", label: t("form.male") }, { value: "FEMALE", label: t("form.female") }]}
        value={user.gender}
        onPick={(value) => gender.mutate({ gender: value })}
      />
      <ChoiceSheet<Language>
        open={choice === "language"}
        onClose={() => setChoice(null)}
        title={t("form.language")}
        options={[{ value: "vi", label: t("form.vi") }, { value: "en", label: t("form.en") }]}
        value={language}
        onPick={(value) => {
          void setLanguage(value);
          setChoice(null);
        }}
      />
    </>
  );
}

/** Asks before signing out of this device; the profile menu and Bảo mật both use it. */
export function confirmSignOut(t: (key: string) => string) {
  Alert.alert(t("profile:security.logout"), t("mEngage:profile.signOutConfirm"), [
    { text: t("mEngage:common.cancel"), style: "cancel" },
    { text: t("profile:security.logout"), style: "destructive", onPress: () => void logout() },
  ]);
}

/** Hiển thị: the effects switch, which applies at once, and the study reminder. */
export function DisplaySection({ user }: { user: UserDto }) {
  const { t } = useTranslation("profile");
  const { t: ta } = useTranslation("mApp");
  const queryClient = useQueryClient();
  const on = user.effectsEnabled !== false;
  const save = useMutation({
    mutationFn: async (enabled: boolean) => (await UserApi.updateEffects({ enabled })).data,
    onSuccess: (saved) => queryClient.setQueryData(currentProfileKey, saved ?? { ...user, effectsEnabled: !on }),
  });
  return (
    <>
      <View className="gap-2">
        <ListGroup title={t("v2.groups.effects")} footer={ta("profile.display.footer")}>
          <SwitchRow icon={Sparkles} label={t("display.effects")} value={on} disabled={save.isPending} onChange={(enabled) => save.mutate(enabled)} />
        </ListGroup>
        {save.isError ? (
          <Text accessibilityRole="alert" className="px-4 text-sm font-sans-semibold text-bad-strong">
            {t("display.failed")}
          </Text>
        ) : null}
      </View>
      <StudyReminderCard />
    </>
  );
}

const pick = (p: LearningProfileAnswers) => ({ goal: p.goal ?? null, level: p.level ?? null, minutesPerDay: p.minutesPerDay ?? null, contentLanguage: p.contentLanguage ?? null });
const KEY = ["profiles", "me", "learning"] as const;
const GOALS = ["CAREER_START", "SKILL_UP", "CERTIFICATE", "PERSONAL"] as const;
const LEVELS = ["BEGINNER", "BASIC", "ADVANCED"] as const;
const MINUTES = [15, 30, 45, 60, 90, 120] as const;
const LANGUAGES = ["VI", "EN", "BOTH"] as const;

type Choice = "goal" | "level" | "minutes" | "language" | "topics";

/** Hồ sơ học tập: privacy switches and the answers as rows; every change saves at once. */
export function LearningSection() {
  const { t } = useTranslation("profile");
  const profile = useQuery({ queryKey: KEY, queryFn: async () => (await UserApi.learningProfile()).data, staleTime: 5 * 60_000 });
  return profile.isPending ? (
    <View className="gap-6">
      <Skeleton className="h-28 rounded-xl" />
      <Skeleton className="h-56 rounded-xl" />
    </View>
  ) : profile.isError || !profile.data ? (
    <EmptyState lucide={WifiOff} title={t("learning.loadFailed")} action={<Button icon={RefreshCw} label={t("learning.retry")} onPress={() => void profile.refetch()} className="mt-2" />} />
  ) : (
    <LearningEditor profile={profile.data} />
  );
}

function LearningEditor({ profile }: { profile: LearningProfile }) {
  const { t } = useTranslation("profile");
  const { t: ta } = useTranslation("mApp");
  const queryClient = useQueryClient();
  const topics = useOnboardingTopics();
  const [sheet, setSheet] = useState<Choice | null>(null);
  const consent = profile.personalizationConsent;
  const save = useMutation({
    mutationFn: async (body: LearningProfileRequest) => (await UserApi.saveLearningProfile(body)).data,
    onMutate: (body) => queryClient.setQueryData<LearningProfile>(KEY, (old) => (old ? { ...old, ...body } : old)),
    onSuccess: (saved) => {
      if (saved) queryClient.setQueryData(KEY, saved);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: KEY }),
  });

  // always the stored answers plus the one change
  const apply = (change: Partial<LearningProfileRequest>) => save.mutate({ ...pick(profile), categoryIds: profile.categoryIds, personalizationConsent: consent, ...change });
  const single = <K extends keyof LearningProfileAnswers>(key: K, value: LearningProfileAnswers[K]) => {
    apply({ [key]: profile[key] === value ? null : value });
    setSheet(null);
  };
  const notSet = ta("profile.notSet");

  return (
    <>
      <ListGroup title={t("v2.groups.privacy")} footer={ta("profile.learning.privacyFooter")}>
        <SwitchRow icon={Target} label={t("learning.consent")} value={consent} disabled={save.isPending} onChange={(v) => apply({ personalizationConsent: v })} />
        <SwitchRow icon={Signal} label={t("learning.usage")} value={profile.usageAnalyticsConsent} disabled={save.isPending} onChange={(v) => apply({ usageAnalyticsConsent: v })} />
      </ListGroup>

      <ListGroup title={t("v2.groups.goals")} footer={ta("profile.learning.goalsFooter")}>
        <Row icon={Target} label={ta("profile.learning.goal")} detail={profile.goal ? t(`learning.goal.${profile.goal}`) : notSet} onPress={() => setSheet("goal")} />
        <Row icon={Signal} label={ta("profile.learning.level")} detail={profile.level ? t(`learning.level.${profile.level}`) : notSet} onPress={() => setSheet("level")} />
        <Row icon={Timer} label={ta("profile.learning.minutes")} detail={profile.minutesPerDay ? t("learning.minutes.value", { count: profile.minutesPerDay }) : notSet} onPress={() => setSheet("minutes")} />
        <Row icon={Languages} label={ta("profile.learning.language")} detail={profile.contentLanguage ? t(`learning.language.${profile.contentLanguage}`) : notSet} onPress={() => setSheet("language")} />
        <Row icon={Tags} label={t("learning.topics")} detail={profile.categoryIds.length ? ta("profile.learning.topicsCount", { count: profile.categoryIds.length }) : notSet} onPress={() => setSheet("topics")} />
      </ListGroup>

      {save.isError ? (
        <Text accessibilityRole="alert" className="px-4 font-sans-semibold text-sm text-bad-strong">
          {t("learning.failed")}
        </Text>
      ) : null}

      <ChoiceSheet open={sheet === "goal"} onClose={() => setSheet(null)} title={t("learning.goal.label")} options={GOALS.map((v) => ({ value: v, label: t(`learning.goal.${v}`) }))} value={profile.goal} onPick={(v) => single("goal", v)} />
      <ChoiceSheet open={sheet === "level"} onClose={() => setSheet(null)} title={t("learning.level.label")} options={LEVELS.map((v) => ({ value: v, label: t(`learning.level.${v}`) }))} value={profile.level} onPick={(v) => single("level", v)} />
      <ChoiceSheet open={sheet === "minutes"} onClose={() => setSheet(null)} title={t("learning.minutes.label")} options={MINUTES.map((v) => ({ value: v, label: t("learning.minutes.value", { count: v }) }))} value={profile.minutesPerDay} onPick={(v) => single("minutesPerDay", v)} />
      <ChoiceSheet open={sheet === "language"} onClose={() => setSheet(null)} title={t("learning.language.label")} options={LANGUAGES.map((v) => ({ value: v, label: t(`learning.language.${v}`) }))} value={profile.contentLanguage} onPick={(v) => single("contentLanguage", v)} />
      <TopicsSheet
        open={sheet === "topics"}
        topics={topics.data}
        loading={topics.isPending}
        selected={profile.categoryIds}
        onDone={(ids) => {
          if ([...ids].sort().join() !== [...profile.categoryIds].sort().join()) apply({ categoryIds: ids });
          setSheet(null);
        }}
      />
    </>
  );
}

/** The topics as chips: several can be picked, so the choice is saved once, when the sheet closes. */
function TopicsSheet({ open, topics, loading, selected, onDone }: { open: boolean; topics?: { id: string; name: string; courseCount: number }[]; loading: boolean; selected: string[]; onDone: (ids: string[]) => void }) {
  const { t } = useTranslation("profile");
  const { t: ta } = useTranslation("mApp");
  const [ids, setIds] = useState(selected);

  // each opening starts from what is stored
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setIds(selected);
  }

  return (
    <Sheet open={open} onClose={() => onDone(ids)} title={t("learning.topics")}>
      <ScrollView contentContainerClassName="gap-4 p-4">
        {loading ? (
          <Skeleton className="h-10 rounded-full" />
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {(topics ?? []).map((topic) => (
              <Chip key={topic.id} label={topic.name} count={topic.courseCount} selected={ids.includes(topic.id)} onPress={() => setIds((list) => (list.includes(topic.id) ? list.filter((x) => x !== topic.id) : [...list, topic.id]))} />
            ))}
          </View>
        )}
        <Text className="font-sans text-sm text-fg-muted">{t("learning.topicsNote")}</Text>
        <Button variant="tactile" size="lg" label={ta("profile.done")} onPress={() => onDone(ids)} />
      </ScrollView>
    </Sheet>
  );
}
