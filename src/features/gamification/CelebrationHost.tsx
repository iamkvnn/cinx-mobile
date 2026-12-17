import { AnimatedView } from "@/shared/ui/styled";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Bird, CircleCheck } from "lucide-react-native";
import { Modal, Pressable, View } from "react-native";
import { FadeInDown, FadeInUp, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "@/features/auth";
import { StreakApi } from "@/shared/api/endpoints/learning-api";
import { Confetti, OwlFlyer, OwlPop } from "@/features/owl";
import { Button, colors, Text } from "@/shared/ui";
import { useCelebration, type Celebration } from "./celebration-store";
import { StreakFlame } from "./StreakFlame";
import { pendingMoment, STREAK_KEY, useStreak } from "./streak";
import { useEffectsOn } from "./use-effects-on";

/**
 * Mount once in the signed-in layout. As on the web, a dark pill drops from the top with the flame and the caption
 * (a finished lesson, a streak milestone or a lost streak), and a card offers the owl item the lesson opened. It also turns
 * the server's pending streak moment (7/30/100 days reached, a streak lost) into a pill once per launch.
 */
export function CelebrationHost() {
  return (
    <>
      <CelebrationLayer />
      <OwlPop />
    </>
  );
}

function CelebrationLayer() {
  useStreakMoment();
  const insets = useSafeAreaInsets();
  const current = useCelebration((s) => s.current);
  const done = useCelebration((s) => s.done);
  const hold = useCelebration((s) => s.hold);
  const effects = useEffectsOn();
  const reduced = useReducedMotion();
  const still = !effects || reduced;
  const { t } = useTranslation(["mEngage", "common"]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!current || hold) return;
    // the owl's flight takes about 3.9 s; an unlock card stays longer
    timer.current = setTimeout(() => done(current.id), current.unlocked ? 9000 : still ? 3600 : 4200);
    return () => clearTimeout(timer.current);
  }, [current, hold, still, done]);

  // the finished course takes the place of the lesson's own celebration
  useEffect(() => {
    if (hold && current?.kind === "lesson") done(current.id);
  }, [hold, current, done]);

  if (!current || hold) return null;
  const close = () => done(current.id);
  const lost = current.kind === "lost";
  // the flame takes the badge's place on a milestone, on the lesson that extends the streak and on one that relights it
  const flame = current.streak != null && (current.kind === "milestone" || current.extended || current.relit || lost);
  const days = lost ? 0 : current.streak ?? 0;
  // the flame bounces when the streak grew, as the web's does
  const flare = flame && !lost ? current.id : 0;
  const sub = current.unlocked ? t("common:owl.caption.unlocked") : !lost && current.streak ? t("common:owl.caption.streak", { n: current.streak }) : null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Pressable accessibilityLabel={t("common:owl.unlock.close")} className="flex-1 px-4" style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }} onPress={close}>
        <AnimatedView entering={effects ? FadeInDown.springify().damping(16) : undefined} className="items-center">
          <View accessibilityRole="alert" className="min-h-13 flex-row items-center gap-2.5 rounded-full bg-ink pl-3.5 pr-5">
            <View className="size-9 items-center justify-center">
              {flame ? (
                <StreakFlame days={days} flare={flare} className="absolute -top-3 h-12 w-10" />
              ) : (
                <View className="size-9 items-center justify-center rounded-full bg-pop">
                  <CircleCheck size={20} color={colors.onPop} />
                </View>
              )}
            </View>
            <Text className="font-sans-extrabold text-lg text-white">{caption(current, t)}</Text>
            {sub ? <Text className="font-sans-bold text-sm text-white/70">{sub}</Text> : null}
          </View>
          {lost ? <Text className="font-sans mt-3 max-w-xs rounded-xl border border-line bg-surface px-4 py-3 text-center text-sm text-fg-muted">{t("mEngage:celebration.lost", { n: current.streak ?? 0 })}</Text> : null}
        </AnimatedView>
        <View className="flex-1" />
        {current.unlocked ? (
          <AnimatedView entering={effects ? FadeInUp.delay(900) : undefined} className="flex-row items-center gap-3 rounded-xl border border-line bg-surface p-3">
            <View className="size-16 items-center justify-center rounded-lg bg-brand-subtle">
              <Bird size={32} color={colors.brand} />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="font-sans-extrabold text-xs tracking-widest text-brand">{t("common:owl.unlock.label")}</Text>
              <Text className="font-sans-extrabold text-base">{t(`common:owl.items.${current.unlocked}`, { defaultValue: current.unlocked })}</Text>
            </View>
            <Button variant="ghost" size="sm" label={t("common:owl.unlock.later")} onPress={close} />
          </AnimatedView>
        ) : null}
      </Pressable>
      {still || lost ? null : (
        <>
          <Confetti key={`c${current.id}`} />
          <OwlFlyer key={current.id} onDone={() => !current.unlocked && close()} />
        </>
      )}
    </Modal>
  );
}

type T = ReturnType<typeof useTranslation>["t"];

function caption(c: Celebration, t: T) {
  if (c.kind === "lost") return t("common:owl.caption.out");
  if (c.kind === "milestone") return t("common:owl.caption.milestone", { n: c.streak ?? 0 });
  return c.relit ? t("common:owl.caption.relit") : t("common:owl.caption.lesson");
}

/** Reads the streak once per launch and queues its pending moment; the server then marks it seen. */
function useStreakMoment() {
  const queryClient = useQueryClient();
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const { data } = useStreak();
  const effects = useEffectsOn();
  const celebrate = useCelebration((s) => s.celebrate);
  const handled = useRef(false);

  useEffect(() => {
    if (!signedIn || handled.current) return;
    const moment = pendingMoment(data);
    if (!moment) return;
    handled.current = true;
    if (effects) {
      celebrate(
        moment.kind === "milestone"
          ? { kind: "milestone", streak: moment.days, extended: false, relit: false, unlocked: null }
          : { kind: "lost", streak: moment.days, extended: false, relit: false, unlocked: null },
      );
    }
    StreakApi.markSeen(moment.kind === "milestone" ? { milestone: moment.days } : { lost: true })
      .then((res) => res.data && queryClient.setQueryData(STREAK_KEY, res.data))
      // not recorded: the moment shows again on the next launch
      .catch(() => undefined);
  }, [data, signedIn, effects, celebrate, queryClient]);
}
