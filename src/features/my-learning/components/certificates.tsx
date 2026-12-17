import { useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { Award, Check, CircleX, Download, Hourglass, Link2, Share2 } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, Text as RNText, View } from "react-native";
import { toApiError } from "@/shared/api/errors";
import { copyText, shareText } from "@/shared/lib/copy";
import type { MyCourse } from "@/shared/types/my-learning";
import { colors, Text } from "@/shared/ui";
import { dayMonth, fullDate, myLearningKeys, percentOf, reapplyCertificate, round1, verificationCode } from "../data";

/** The paper's own colours: a picture of a printed certificate, not interface tokens. */
const PAPER = { bg: "#fff8e7", edge: "#e9d9a0", gold: "#a16207", ink: "#1c1917", sub: "#78716c", rule: "#d6c89a", code: "#a8a29e", seal: "#84cc16" };

/** Issued certificates newest first (or in the given order), and requests (refused first, then pending). */
export function splitCertificates(courses: MyCourse[]) {
  const issued = courses.filter((c) => c.certificate?.status === "APPROVED").sort((a, b) => (b.certificate?.approvedAt ?? "").localeCompare(a.certificate?.approvedAt ?? ""));
  const requests = courses
    .filter((c) => c.certificate?.status === "PENDING" || c.certificate?.status === "REJECTED")
    .sort((a, b) => Number(b.certificate?.status === "REJECTED") - Number(a.certificate?.status === "REJECTED"));
  return { issued, requests };
}

/** Re-apply for a refused certificate, with the web's three outcomes as alerts. */
export function useReapply() {
  const { t } = useTranslation("myLearning");
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  async function reapply(courseId: string) {
    setBusyId(courseId);
    try {
      await reapplyCertificate(courseId);
      Alert.alert(t("toast.reapplied"));
    } catch (error) {
      const code = toApiError(error)?.code;
      if (code === "COURSE_NOT_COMPLETED") Alert.alert(t("toast.notCompleted"));
      else if (code !== "CERTIFICATE_ALREADY_APPLIED") Alert.alert(t("toast.reapplyFailed"));
    } finally {
      setBusyId(null);
      await queryClient.invalidateQueries({ queryKey: myLearningKeys.courses });
    }
  }
  return { reapply, busyId };
}

/** An issued certificate drawn as one (paper, gold rule, name, course, date and score, seal, signature, code) and its actions. */
export function CertificatePaper({ course, learnerName }: { course: MyCourse; learnerName: string }) {
  const { t } = useTranslation("myLearning");
  const certificate = course.certificate!;
  const issued = certificate.approvedAt ? fullDate(certificate.approvedAt) : "—";
  const url = certificate.certificateUrl;
  return (
    <View className="gap-2.5">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("certs.paper.label", { title: course.title, date: issued })}
        className="aspect-[1.414] items-center overflow-hidden rounded-2xl border px-5 pb-3 pt-4"
        style={{ backgroundColor: PAPER.bg, borderColor: PAPER.edge, borderWidth: 1.5 }}
      >
        <View className="flex-row items-center gap-1.5">
          <View className="size-[15px] rounded-[5px] bg-brand" />
          <RNText className="font-sans-extrabold text-[11.5px] text-brand">cinx</RNText>
        </View>
        <RNText className="mt-[7px] font-sans-extrabold text-[9px] tracking-[2px]" style={{ color: PAPER.gold }}>{t("certs.paper.kind")}</RNText>
        <RNText className="mt-[7px] font-sans-semibold text-[10px]" style={{ color: PAPER.sub }}>{t("certs.paper.certifies")}</RNText>
        <RNText numberOfLines={1} className="mt-0.5 border-b px-4 pb-[3px] font-sans-extrabold text-[21px] italic text-ink" style={{ borderColor: PAPER.edge }}>{learnerName}</RNText>
        <RNText className="mt-[7px] font-sans-semibold text-[10px]" style={{ color: PAPER.sub }}>{t("certs.paper.completed")}</RNText>
        <RNText numberOfLines={2} className="mt-[3px] text-center font-sans-extrabold text-sm leading-snug" style={{ color: PAPER.ink }}>{course.title}</RNText>
        <View className="mt-auto w-full flex-row items-end gap-2.5">
          <View className="flex-1">
            <RNText className="mb-[3px] border-b pb-[3px] font-sans-extrabold text-[11px]" style={{ color: PAPER.ink, borderColor: PAPER.rule }}>{issued}</RNText>
            <RNText className="font-sans-semibold text-[9.5px] leading-snug" style={{ color: PAPER.sub }}>
              {t("certs.paper.issuedOn")}
              {course.avgScore != null ? t("certs.paper.score", { score: round1(course.avgScore) }) : ""}
            </RNText>
          </View>
          <View className="size-[46px] items-center justify-center rounded-full" style={{ backgroundColor: PAPER.seal, borderWidth: 3, borderColor: PAPER.bg }}>
            <Award size={21} color={colors.onPop} />
          </View>
          <View className="flex-1">
            <RNText numberOfLines={1} className="mb-[3px] border-b pb-[3px] text-right font-sans-bold text-xs italic" style={{ color: PAPER.ink, borderColor: PAPER.rule }}>{course.instructor?.name ?? ""}</RNText>
            <RNText className="text-right font-sans-semibold text-[9.5px] leading-snug" style={{ color: PAPER.sub }}>{t("certs.paper.instructor")}</RNText>
          </View>
        </View>
        <RNText className="mt-[5px] font-sans-bold text-[8.5px] tracking-widest" style={{ color: PAPER.code }}>{t("certs.paper.code", { code: verificationCode(certificate.id) })}</RNText>
      </View>
      {url ? (
        <View className="flex-row gap-2">
          <Pressable accessibilityRole="button" onPress={() => void WebBrowser.openBrowserAsync(url)} className="h-[38px] flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-ink">
            <Download size={14} color={colors.white} />
            <RNText className="font-sans-extrabold text-[12.5px] text-white">{t("certs.download")}</RNText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void copyText(url, t("toast.copied"))} className="h-[38px] flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-line-strong bg-surface">
            <Link2 size={14} color={colors.fg} />
            <RNText className="font-sans-extrabold text-[12.5px] text-fg">{t("certs.copy")}</RNText>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t("mEngage:copy.share")} onPress={() => void shareText(url)} className="size-[38px] items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-surface">
            <Share2 size={14} color={colors.fg} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/** A dashed empty frame at the end of the shelf: the certificate closest to being earned. */
export function NextCertificateFrame({ course }: { course: MyCourse }) {
  const { t } = useTranslation("myLearning");
  const pct = percentOf(course);
  const left = Math.max(0, course.totalItems - course.completedItems);
  return (
    <View className="aspect-[1.414] items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand/30 bg-brand/5 p-[18px]">
      <View className="size-[46px] items-center justify-center rounded-full bg-brand-subtle">
        <Award size={22} color={colors.brand} />
      </View>
      <RNText className="font-sans-extrabold text-[10.5px] tracking-widest text-brand">{t("certs.nextKind")}</RNText>
      <Text numberOfLines={2} className="text-center font-sans-extrabold text-[15px] leading-snug">{course.title}</Text>
      <View accessibilityLabel={t("course.progressLabel", { pct })} className="h-[7px] w-[70%] overflow-hidden rounded-[7px] bg-soft">
        <View className="h-full bg-pop" style={{ width: `${pct}%` }} />
      </View>
      <Text className="text-center font-sans-semibold text-xs leading-snug text-fg-muted">{t("certs.nextLeft", { n: left })}</Text>
    </View>
  );
}

type StepState = { label: string; done?: boolean; current?: boolean };

/** The request's four stages as a stepper: a dot per stage on a line, the label under it, four equal columns. */
function Stepper({ steps }: { steps: StepState[] }) {
  const reached = (s?: StepState) => Boolean(s?.done || s?.current);
  return (
    <View className="flex-row">
      {steps.map((step, i) => (
        <View key={step.label} className="flex-1 items-center">
          <View className="w-full flex-row items-center">
            <View className="h-0.5 flex-1" style={{ backgroundColor: i === 0 ? "transparent" : reached(step) ? colors.ok : colors.line }} />
            <View className={`size-5 items-center justify-center rounded-full ${step.done ? "bg-ok" : step.current ? "bg-warn-subtle" : "bg-soft"}`}>
              {step.done ? <Check size={12} color={colors.white} strokeWidth={3} /> : step.current ? <Hourglass size={11} color={colors.warn} /> : null}
            </View>
            <View className="h-0.5 flex-1" style={{ backgroundColor: i === steps.length - 1 ? "transparent" : steps[i + 1]?.done ? colors.ok : colors.line }} />
          </View>
          <RNText numberOfLines={2} className={`mt-1.5 px-0.5 text-center text-[11px] leading-[14px] ${step.current ? "font-sans-extrabold text-warn-strong" : step.done ? "font-sans-bold text-fg-muted" : "font-sans-semibold text-fg-subtle"}`}>
            {step.label}
          </RNText>
        </View>
      ))}
    </View>
  );
}

/** A certificate request that is not issued: pending with its steps, or refused with the reason, Vào khoá and Gửi lại. */
export function CertificateRequestRow({ course, busy, onReapply }: { course: MyCourse; busy: boolean; onReapply: () => void }) {
  const { t } = useTranslation("myLearning");
  const router = useRouter();
  const certificate = course.certificate!;
  const refused = certificate.status === "REJECTED";
  return (
    <View className={`gap-3.5 rounded-xl px-4 py-3.5 ${refused ? "border border-bad/30 bg-bad-subtle" : "bg-surface"}`}>
      <View className="flex-row items-center gap-3">
        <View className={`size-10 items-center justify-center rounded-lg ${refused ? "bg-bad-subtle" : "bg-warn-subtle"}`}>{refused ? <CircleX size={20} color={colors.bad} /> : <Hourglass size={20} color={colors.warn} />}</View>
        <View className="min-w-0 flex-1 gap-1">
          <Text numberOfLines={2} className="font-sans-extrabold text-sm leading-snug">{course.title}</Text>
          {refused ? <Text className="font-sans-semibold text-xs leading-snug text-bad-strong">{certificate.rejectionReason ? t("certs.reason", { reason: certificate.rejectionReason }) : t("certs.noReason")}</Text> : null}
        </View>
      </View>
      {refused ? (
        <View className="flex-row justify-end gap-2">
          <Pressable accessibilityRole="button" onPress={() => router.push(`/courses/${course.courseId}`)} className="h-9 justify-center rounded-lg border-[1.5px] border-line-strong bg-surface px-3.5">
            <RNText className="font-sans-extrabold text-[12.5px] text-fg">{t("certs.openCourse")}</RNText>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={onReapply} className={`h-9 justify-center rounded-lg bg-ink px-3.5 ${busy ? "opacity-60" : ""}`}>
            <RNText className="font-sans-extrabold text-[12.5px] text-white">{t("certs.reapply")}</RNText>
          </Pressable>
        </View>
      ) : (
        <>
          <Stepper
            steps={[
              { label: t("certs.steps.studied"), done: true },
              { label: t("certs.steps.sent", { date: certificate.requestedAt ? dayMonth(certificate.requestedAt) : "" }), done: true },
              { label: t("certs.steps.review"), current: true },
              { label: t("certs.steps.issue") },
            ]}
          />
          <Text className="font-sans-semibold text-xs leading-snug text-fg-subtle">{t("certs.usually")}</Text>
        </>
      )}
    </View>
  );
}

/** "Chứng chỉ" sub-heading: a small caps title, a count line, an optional action. */
export function SubHeading({ title, meta }: { title: string; meta: string }) {
  return (
    <View className="mb-2.5 mt-1 min-h-9 flex-row items-center gap-2.5">
      <RNText className="font-sans-extrabold text-[11.5px] tracking-widest text-fg-muted">{title}</RNText>
      <RNText className="flex-1 font-sans-semibold text-[12.5px] text-fg-subtle">{meta}</RNText>
    </View>
  );
}
