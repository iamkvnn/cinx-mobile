import { useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import { Award, Loader2, Star } from "lucide-react-native";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCelebration } from "@/features/gamification";
import { myLearningKeys } from "@/features/my-learning/data";
import { CERTIFICATE_SEAL, useStill } from "@/features/owl";
import { CertificateApi } from "@/shared/api/endpoints/learning-api";
import type { CertificateRequestResponse } from "@/shared/types";
import { colors, Text } from "@/shared/ui";
import { AnimatedView, Image } from "@/shared/ui/styled";
import { usePlayerCourse } from "../data";
import { FinishedStage, stageSize } from "./FinishedStage";
import { useFinishedMoment } from "./store";

const seenKey = (courseId: string) => `cinx.finished.${courseId}`;

/**
 * The course-finished moment (cinx-web PlayerPage + CourseFinishedDialog): once per course on this device, when the
 * course's progress turns completed. Mount it in the player; it renders nothing until then.
 */
export function CourseFinished({ courseId }: { courseId: string }) {
  const { progress } = usePlayerCourse(courseId);
  const [open, setOpen] = useState(false);
  const fired = useRef(false);
  const completed = progress.data?.summary?.isCompleted === true;

  useEffect(() => {
    if (!completed || fired.current) return;
    fired.current = true;
    // a storage that cannot be read shows the moment once rather than never
    void SecureStore.getItemAsync(seenKey(courseId))
      .catch(() => null)
      .then((seen) => {
        if (seen) return;
        void SecureStore.setItemAsync(seenKey(courseId), "1").catch(() => undefined);
        setOpen(true);
      });
  }, [completed, courseId]);

  // the finished course takes the place of the lesson's own celebration
  useEffect(() => {
    useCelebration.getState().setHold(open);
    return () => useCelebration.getState().setHold(false);
  }, [open]);

  return open ? <FinishedScreen courseId={courseId} onClose={() => { useFinishedMoment.getState().setPhase("off"); setOpen(false); }} /> : null;
}

function FinishedScreen({ courseId, onClose }: { courseId: string; onClose: () => void }) {
  const { t } = useTranslation("player");
  const { t: tm } = useTranslation("mApp");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const still = useStill();
  const phase = useFinishedMoment((s) => s.phase);
  const { course, progress, certificate } = usePlayerCourse(courseId);
  const [override, setOverride] = useState<CertificateRequestResponse | undefined>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const summary = progress.data?.summary;
  const hasCertificate = Boolean(course.data?.hasCertificate);
  const passed = Boolean(summary?.isPassed);
  const request = override ?? certificate.data ?? null;
  const approved = request?.status === "APPROVED";
  const sent = Boolean(request?.id);
  const total = summary?.totalItems ?? 0;
  const top = insets.top + 20;
  const { width } = useWindowDimensions();
  const { height: stageHeight } = stageSize(width, hasCertificate);
  const words = phase === "grow" || phase === "done";

  async function apply() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await CertificateApi.applyForCertificate(courseId);
      setOverride(res.data);
      void certificate.refetch();
      void queryClient.invalidateQueries({ queryKey: myLearningKeys.courses });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const go = (path: "/certificates" | "/learning" | `/courses/${string}`) => {
    onClose();
    router.navigate(path);
  };
  const rise = (n: number) => (still ? undefined : FadeInDown.delay(n * 90).springify().damping(18));

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View className="flex-1 bg-ink">
        <View style={{ height: top + stageHeight }} />
        {words ? (
          <ScrollView contentContainerClassName="items-center gap-2 px-6 pb-4" showsVerticalScrollIndicator={false}>
            {hasCertificate ? null : (
              <AnimatedView entering={rise(0)} className="mb-1 size-20 items-center justify-center rounded-full bg-pop">
                <Award size={38} color={colors.onPop} />
              </AnimatedView>
            )}
            <AnimatedView entering={rise(0)}>
              <Text className="font-sans-extrabold text-xs tracking-widest text-pop">{t("finished.done", { n: total })}</Text>
            </AnimatedView>
            <AnimatedView entering={rise(1)}>
              <Text className="text-center font-sans-extrabold text-2xl leading-tight text-white">{t("finished.title")}</Text>
            </AnimatedView>
            <AnimatedView entering={rise(2)}>
              <Text className="text-center font-sans-semibold text-sm text-white/70">{course.data?.title ?? ""}</Text>
            </AnimatedView>

            {hasCertificate ? (
              <AnimatedView entering={rise(3)} className="mt-3 w-full flex-row items-center gap-3 rounded-2xl bg-white/10 p-3">
                <View className="size-10 items-center justify-center rounded-xl bg-white/10">
                  <Image accessibilityLabel={tm("finished.stampLabel")} source={CERTIFICATE_SEAL} contentFit="contain" style={{ width: 34, height: 34 }} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="font-sans-extrabold text-sm text-white">{t("finished.cert")}</Text>
                  <Text className="font-sans-semibold text-xs text-white/65">{failed ? t("finished.certFailed") : passed ? t("finished.certText") : t("finished.certNotPassed")}</Text>
                </View>
                {approved ? (
                  <Action label={tm("finished.seeCertificate")} onPress={() => go("/certificates")} tone="pop" />
                ) : sent ? (
                  <View className="rounded-xl bg-white/10 px-3 py-2">
                    <Text className="font-sans-extrabold text-xs text-pop">{t("finished.certSent")}</Text>
                  </View>
                ) : (
                  <Action label={t("finished.certGet")} onPress={() => void apply()} tone="pop" disabled={!passed || busy} loading={busy} />
                )}
              </AnimatedView>
            ) : null}

            <AnimatedView entering={rise(4)} className="mt-1 w-full flex-row items-center gap-3 rounded-2xl bg-white/10 p-3">
              <View className="size-10 items-center justify-center rounded-xl bg-white/10">
                <Star size={20} color={colors.star} fill={colors.star} />
              </View>
              <Text className="min-w-0 flex-1 font-sans-extrabold text-sm text-white">{t("finished.review")}</Text>
              <Action label={tm("finished.reviewCta")} onPress={() => go(`/courses/${courseId}`)} tone="soft" />
            </AnimatedView>
          </ScrollView>
        ) : (
          <View className="flex-1" />
        )}
        {words ? (
          <AnimatedView entering={rise(5)} className="flex-row items-center gap-3 px-6 pt-2" style={{ paddingBottom: insets.bottom + 16 }}>
            <View className="flex-1">
              <Action label={still ? t("finished.close") : t("finished.later")} onPress={onClose} tone="soft" block />
            </View>
            <View className="flex-1">
              <Action label={tm("finished.keepLearning")} onPress={() => go("/learning")} tone="pop" block />
            </View>
          </AnimatedView>
        ) : null}
        <FinishedStage top={top} withCertificate={hasCertificate} still={still} />
      </View>
    </Modal>
  );
}

/** A button on the dark screen: the lime pop, or a quiet white one. */
function Action({ label, onPress, tone, disabled, loading, block }: { label: string; onPress: () => void; tone: "pop" | "soft"; disabled?: boolean; loading?: boolean; block?: boolean }): ReactNode {
  const pop = tone === "pop";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      className={`flex-row items-center justify-center gap-1.5 rounded-xl px-3.5 active:opacity-80 ${block ? "h-12" : "h-10"} ${pop ? "bg-pop" : "bg-white/10"} ${disabled ? "opacity-50" : ""}`}
      style={pop ? { borderBottomWidth: 3, borderBottomColor: colors.popDepth } : undefined}
    >
      {loading ? <Loader2 size={16} color={colors.onPop} /> : null}
      <Text className={`font-sans-extrabold ${block ? "text-base" : "text-sm"} ${pop ? "text-on-pop" : "text-white"}`}>{label}</Text>
    </Pressable>
  );
}
