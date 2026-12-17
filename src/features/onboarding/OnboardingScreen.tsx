import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HatchOwl } from "@/features/owl";
import { ArrowLeft, ArrowRight, Clock, Gauge, Languages, LogOut, Target, UserRound, type LucideIcon } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Pressable, ScrollView, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { SafeAreaView } from "@/shared/ui/styled";
import { completeOnboarding, logout, onboardProfile, useAuthStore } from "@/features/auth";
import { toApiError } from "@/shared/api/errors";
import type { LearningProfileAnswers } from "@/shared/types";
import { Button, colors, Logo, Text } from "@/shared/ui";
import { buildRequest, useAgreement, useBodyKey, useOnboardingTopics, validate, type ProfileDraft } from "./data";
import { LABELS, NameStep, QUESTIONS, QuestionStep, TopicsStep } from "./steps";

// the name, four goal questions and the topics
const SCREENS = 6;

const firstName = (name: string) => name.trim().split(/\s+/).pop() ?? "";

/**
 * The web's onboarding stage on a phone: the logo, one bar that fills with each screen, the owl's egg beside its
 * question, what it has remembered, and the answer panel. Shown while the signed-in user has no profile; the routing
 * reads the profile, so saving it opens the app.
 */
export function OnboardingScreen() {
  const { t } = useTranslation("onboarding");
  const { t: tp } = useTranslation("profile");
  const queryClient = useQueryClient();
  const claims = useAuthStore((s) => s.claims);
  const [screen, setScreen] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>({ name: claims?.name ?? "", phone: "", gender: null, bio: "" });
  const [attempted, setAttempted] = useState(false);
  const [answers, setAnswers] = useState<LearningProfileAnswers>({});
  const [topicIds, setTopicIds] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const topics = useOnboardingTopics();
  const agreement = useAgreement();
  const keyFor = useBodyKey();
  const errors = useMemo(() => (attempted ? validate(draft) : {}), [attempted, draft]);

  const mutation = useMutation({
    mutationFn: (body: ReturnType<typeof buildRequest>) => onboardProfile(body, keyFor(body)),
    onSuccess: (response) => completeOnboarding(queryClient, response.data),
    // the profile is already there (an earlier attempt reached the server): the same ending
    onError: async (error) => {
      if (toApiError(error)?.status === 409) await completeOnboarding(queryClient);
    },
  });
  const failed = mutation.isError && toApiError(mutation.error)?.status !== 409;
  const blocked = mutation.isPending || agreement.pending || (agreement.required && !agreed);

  function next() {
    if (screen === 0) {
      setAttempted(true);
      const found = validate(draft);
      if (found.name || found.phone || !draft.name.trim()) return;
    }
    setScreen(screen + 1);
  }

  function finish(withTopics: boolean) {
    if (blocked) return;
    mutation.mutate(buildRequest(draft, withTopics ? topicIds : [], agreement.required ? agreement.ids : [], answers));
  }

  const q = screen >= 1 && screen <= QUESTIONS.length ? QUESTIONS[screen - 1] : null;
  const first = firstName(draft.name);
  const ask =
    screen === 0
      ? { title: t("v2.a.hello"), sub: t("v2.a.helloSub") }
      : q
        ? { title: tp(`learning.${LABELS[q]}.label`), sub: t(`v2.a.why.${LABELS[q]}`), greet: screen === 1 && first ? t("v2.a.greet", { name: first }) : null }
        : { title: t("v2.a.topicsTitle"), sub: t("v2.a.topicsSub") };

  const picked = q ? answers[q] != null : false;
  const memory = useMemory(screen, draft, answers);

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-4 pb-1 pt-4">
        <Logo wordmark={false} size={32} />
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: SCREENS, now: screen + 1 }} className="flex-1 flex-row gap-1">
          {Array.from({ length: SCREENS }, (_, k) => (
            <View key={k} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-strong/50">
              <View className="h-full rounded-full bg-brand" style={{ width: k < screen ? "100%" : k === screen ? "50%" : "0%" }} />
            </View>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("signOut")} hitSlop={10} onPress={() => void logout()} className="size-9 items-center justify-center rounded-md active:bg-soft">
          <LogOut size={18} color={colors.fgMuted} />
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-4 pb-8 pt-5">
          <View className="flex-row items-end gap-3">
            <Egg progress={screen / SCREENS} screen={screen} />
            <View accessibilityLiveRegion="polite" className="flex-1 gap-2 rounded-xl bg-surface px-5 py-4">
              <Text className="font-sans-bold text-xl leading-snug">
                {"greet" in ask && ask.greet ? <Text className="font-sans-bold text-xl text-brand">{ask.greet} </Text> : null}
                {ask.title}
              </Text>
              {ask.sub ? <Text className="font-sans text-sm text-fg-muted">{ask.sub}</Text> : null}
            </View>
          </View>

          {memory.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4" className="-mx-4 grow-0">
              {memory.map((item) => (
                <View key={item.key} className="flex-row items-center gap-1.5 rounded-full bg-surface px-3 py-1.5">
                  <item.icon size={13} color={colors.brand} />
                  <Text numberOfLines={1} className="max-w-48 font-sans-semibold text-xs">
                    {item.text}
                  </Text>
                </View>
              ))}
            </ScrollView>
          ) : null}

          <View className="gap-5 rounded-xl bg-surface p-4">
            {screen === 0 ? <NameStep draft={draft} errors={errors} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} /> : null}
            {q ? <QuestionStep keyName={q} answers={answers} onChange={setAnswers} /> : null}
            {screen === SCREENS - 1 ? (
              <TopicsStep
                topics={topics}
                topicIds={topicIds}
                onToggle={(id) => setTopicIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))}
                agreement={agreement}
                agreed={agreed}
                onAgree={setAgreed}
                failed={failed}
              />
            ) : null}

            <View className="flex-row flex-wrap items-center gap-2 border-t border-line pt-4">
              {screen > 0 ? <Button variant="ghost" size="lg" icon={ArrowLeft} label={t("v2.back")} disabled={mutation.isPending} onPress={() => setScreen(screen - 1)} /> : null}
              <View className="ml-auto flex-row flex-wrap items-center justify-end gap-2">
                {q ? <Button variant="ghost" size="lg" label={t("v2.a.skipQuestion")} onPress={next} /> : null}
                {screen === SCREENS - 1 ? <Button variant="ghost" size="lg" label={t("interests.skip")} disabled={blocked} onPress={() => finish(false)} /> : null}
                {screen < SCREENS - 1 ? (
                  <Button variant="tactile" size="lg" label={t("profile.next")} iconRight={ArrowRight} onPress={next} disabled={screen === 0 ? !draft.name.trim() : q ? !picked : false} />
                ) : (
                  <Button variant="tactile" size="lg" label={mutation.isPending ? t("interests.busy") : t("interests.finish")} loading={mutation.isPending} disabled={blocked} onPress={() => finish(true)} />
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** What the owl has remembered so far, in the order it asked. */
function useMemory(screen: number, draft: ProfileDraft, answers: LearningProfileAnswers) {
  const { t } = useTranslation("onboarding");
  const { t: tp } = useTranslation("profile");
  const items: { key: string; icon: LucideIcon; text: string }[] = [
    { key: "name", icon: UserRound, text: screen > 0 ? draft.name.trim() : "" },
    { key: "goal", icon: Target, text: answers.goal ? tp(`learning.goal.${answers.goal}`) : "" },
    { key: "level", icon: Gauge, text: answers.level ? tp(`learning.level.${answers.level}`) : "" },
    { key: "minutes", icon: Clock, text: answers.minutesPerDay ? t("v2.perDay", { count: answers.minutesPerDay }) : "" },
    { key: "language", icon: Languages, text: answers.contentLanguage ? tp(`learning.language.${answers.contentLanguage}`) : "" },
  ];
  return items.filter((item) => item.text);
}

/** The owl's nest: a ring that fills with each screen around the Rive owl, which hatches and says a line per screen. */
function Egg({ progress, screen }: { progress: number; screen: number }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" className="size-20 items-center justify-center">
      <Svg width={80} height={80} viewBox="0 0 100 100" style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={50} cy={50} r={r} fill="none" stroke={colors.line} strokeWidth={3} />
        <Circle cx={50} cy={50} r={r} fill="none" stroke={colors.brand} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${Math.max(progress, 0.01) * c} ${c}`} />
      </Svg>
      <View className="size-14 items-center justify-center overflow-hidden rounded-full bg-brand-subtle">
        <HatchOwl hatch line={Math.min(screen, 3)} />
      </View>
    </View>
  );
}
