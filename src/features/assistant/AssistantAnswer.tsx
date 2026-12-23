import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowRight, Brain, CalendarDays, Check, ChevronDown, CirclePlay, Copy, Flag, PencilRuler, Route, TriangleAlert, type LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { copyText } from "@/shared/lib/copy";
import type { AgentLink, AnswerReportReason, LessonSuggestion, PendingActionStatus, ProposedAction, StudyPlanChangePreview, StudyPlanSide } from "@/shared/types";
import { Button, colors, Text } from "@/shared/ui";
import { applyAgentChanges } from "./changes";
import { clock, linkTimestamps, splitCheckQuestion } from "./lib";
import { withoutCardUrls } from "@/shared/api/assistant-stream";
import { CourseImage } from "../catalog/CourseImage";
import { Markdown } from "./Markdown";
import { assistantKeys, usePendingAction, usePendingActionStatus } from "./queries";
import type { PanelVariant } from "./asks";
import type { TurnStep, TurnView } from "./useAssistantTurn";
import { invalidateRoots, planRoots } from "@/shared/query/keys";

interface AssistantAnswerProps {
  turn: TurnView;
  variant: PanelVariant;
  sessionId: string | null;
  onSeek?: (seconds: number) => void;
  /** Opens a route; the host closes itself first when it is a sheet. */
  go: (href: string | { pathname: string; params?: Record<string, string> }) => void;
}

/** The assistant's side of one turn, without a bubble: the work as one line, the answer, the check question, proposals. */
export function AssistantAnswer({ turn, variant, sessionId, onSeek, go }: AssistantAnswerProps) {
  const { t } = useTranslation("assistant");
  const [open, setOpen] = useState(false);
  const streaming = turn.phase === "streaming";
  const position = turn.positionMs !== undefined ? clock(turn.positionMs) : null;
  const label = (step: TurnStep | undefined, state: "run" | "done") =>
    // context "at" picks the `run_at`/`done_at` wording when the turn was asked at a video moment
    step ? t(`tools.${step.name}.${state}`, { time: position ?? "", context: position ? "at" : undefined, defaultValue: t(`tools.default.${state}`) }) : t(`tools.default.${state}`);
  const running = [...turn.steps].reverse().find((step) => step.status === "run");
  const lastDone = [...turn.steps].reverse().find((step) => step.status === "done");
  const { body, check } = variant === "tutor" && turn.phase === "done" ? splitCheckQuestion(turn.text) : { body: turn.text, check: null };
  const folded = turn.plan.length > 0 || turn.steps.length > 0;
  // the draft card already opens the workspace: one card for one draft
  const hasDraft = turn.actions.some((action) => action.type.startsWith("learning_path."));
  const links = hasDraft ? turn.links.filter((link) => link.kind !== "workspace") : turn.links;
  const seek = variant === "tutor" ? linkTimestamps : (text: string) => text;

  return (
    <View className="gap-2">
      {streaming ? (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" color={colors.ai} />
          <Text className="flex-1 font-sans-semibold text-xs text-fg-subtle">{running ? label(running, "run") : turn.plan[0] ?? t(`status.${variant}`)}</Text>
        </View>
      ) : folded && turn.phase === "done" ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} className="min-h-9 flex-row items-center gap-1.5 self-start">
          <Check size={14} color={colors.okStrong} />
          <Text className="font-sans-semibold text-xs text-fg-subtle">
            {turn.steps.length > 1 ? t("agent.stepsDone", { count: turn.steps.length }) : lastDone ? label(lastDone, "done") : t("tools.default.done")}
          </Text>
          <ChevronDown size={14} color={colors.fgSubtle} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
        </Pressable>
      ) : null}

      {open ? (
        <View className="ml-2 gap-2 border-l border-line py-0.5 pl-3">
          {turn.plan.map((step, i) => (
            <Text key={`p${i}`} className="font-sans text-xs text-fg-muted">
              {i + 1}. {step}
            </Text>
          ))}
          {turn.steps.map((step) => (
            <View key={step.callId} className="flex-row items-center gap-2">
              <View className={`size-4 items-center justify-center rounded-full ${step.status === "error" ? "bg-bad-subtle" : "bg-ai-subtle"}`}>
                {step.status === "error" ? <TriangleAlert size={10} color={colors.bad} /> : <Check size={10} color={colors.ai} />}
              </View>
              <Text className="flex-1 font-sans-semibold text-xs">{label(step, "done")}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {body ? <Markdown text={seek(withoutCardUrls(body, turn.links))} onSeek={onSeek} /> : null}
      {turn.phase === "stopped" ? <Text className="font-sans-semibold text-xs text-fg-subtle">{t("stopped")}</Text> : null}
      {check ? (
        <View className="rounded-xl bg-pop-subtle px-3 py-2">
          <Markdown text={seek(check)} onSeek={onSeek} />
        </View>
      ) : null}
      {turn.lesson ? <NextLessonCard lesson={turn.lesson} go={go} /> : null}
      {links.length ? <AgentLinks links={links} go={go} /> : null}
      {turn.phase === "done" && turn.text ? (
        <View className="flex-row flex-wrap items-center gap-x-4">
          <CopyAnswer text={turn.text} />
          {turn.turnId ? <ReportAnswer turnId={turn.turnId} /> : null}
        </View>
      ) : null}
      {turn.actions.map((action) =>
        action.type === "memory.save" ? (
          <MemoryCard key={action.id} action={action} />
        ) : action.type === "study_plan.replace" ? (
          <StudyPlanCard key={action.id} action={action} go={go} />
        ) : action.type.startsWith("learning_path.") ? (
          <ProposedCard key={action.id} action={action} sessionId={sessionId} go={go} />
        ) : null,
      )}
    </View>
  );
}

type Go = AssistantAnswerProps["go"];

/** "Chép": the answer's text onto the clipboard; the label confirms in place because the panel may sit in a sheet over the snackbar. */
function CopyAnswer({ text }: { text: string }) {
  const { t } = useTranslation("assistant");
  const [done, setDone] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void copyText(text, t("agent.copied"));
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
      className="min-h-9 flex-row items-center gap-1 self-start"
    >
      {done ? <Check size={12} color={colors.okStrong} /> : <Copy size={12} color={colors.fgSubtle} />}
      <Text className={`font-sans-bold text-xs ${done ? "text-ok-strong" : "text-fg-subtle"}`}>{done ? t("agent.copied") : t("agent.copy")}</Text>
    </Pressable>
  );
}

/** A tappable card with an icon tile, a title, a subtitle and a trailing action label. */
function LinkCard({ icon: L, title, subtitle, action, onPress }: { icon: LucideIcon; title: string; subtitle?: string | null; action: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="flex-row items-center gap-3 rounded-xl border border-line bg-canvas p-2.5 active:bg-soft">
      <View className="size-10 items-center justify-center rounded-lg bg-brand-subtle">
        <L size={20} color={colors.brand} />
      </View>
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-sans-bold text-sm leading-snug">
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} className="font-sans text-xs text-fg-subtle">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="h-8 flex-row items-center gap-1 rounded-md bg-brand px-3">
        <Text className="font-sans-extrabold text-xs text-on-brand">{action}</Text>
        <ArrowRight size={14} color={colors.white} />
      </View>
    </Pressable>
  );
}

const lessonRoute = (courseId: string, lessonId: string, seconds?: number | null) => ({
  pathname: "/learn/[courseId]",
  params: { courseId, lessonId, ...(seconds ? { t: String(Math.floor(seconds)) } : {}) },
});

/** The coach's recommended lesson, opened in the player at that lesson. */
function NextLessonCard({ lesson, go }: { lesson: LessonSuggestion; go: Go }) {
  const { t } = useTranslation("assistant");
  return (
    <LinkCard icon={CirclePlay} title={lesson.lessonTitle ?? t("nextLesson.fallback")} subtitle={lesson.courseTitle} action={t("agent.study")} onPress={() => go(lessonRoute(lesson.courseId, lesson.lessonId))} />
  );
}

const LINK_ICON: Record<Exclude<AgentLink["kind"], "course">, LucideIcon> = { path: Route, workspace: PencilRuler, lesson: CirclePlay };

/** The places the agent offers to open, as cards; the agent never moves the screen itself. */
function CourseLink({ link, go }: { link: AgentLink; go: Go }) {
  const { t, i18n } = useTranslation("assistant");
  const facts = [
    link.rating != null && link.rating > 0 && `★ ${Number(link.rating).toFixed(1)}`,
    link.durationMin != null && link.durationMin > 0 && t("link.courseDuration", { minutes: link.durationMin }),
    link.enrolled ? t("link.courseEnrolled") : link.price != null && Number(link.price).toLocaleString(i18n.language, { style: "currency", currency: "VND" }),
  ].filter(Boolean).join(" · ");
  return (
    <Pressable accessibilityRole="link" className="flex-row items-center gap-3 rounded-xl border border-line bg-canvas p-2.5 active:bg-soft"
      onPress={() => go(`/${link.enrolled ? "learn" : "courses"}/${encodeURIComponent(link.courseId ?? "")}`)}>
      <CourseImage uri={link.thumbnail} className="h-16 w-20" rounded="rounded-lg" />
      <View className="flex-1 gap-1">
        <Text numberOfLines={2} className="font-sans-bold text-sm">{link.title}</Text>
        {facts ? <Text className="text-xs text-fg-muted">{facts}</Text> : null}
        <Text className="font-sans-bold text-xs text-brand">{t(link.enrolled ? "link.resumeCourse" : "link.viewCourse")} →</Text>
      </View>
    </Pressable>
  );
}

function AgentLinks({ links, go }: { links: AgentLink[]; go: Go }) {
  const { t } = useTranslation("assistant");
  const target = (link: AgentLink) => {
    if (link.kind === "path") return `/paths/${encodeURIComponent(link.pathId ?? "")}`;
    if (link.kind === "workspace") return `/paths/draft/${encodeURIComponent(link.sessionId ?? "")}`;
    return lessonRoute(link.courseId ?? "", link.lessonId ?? "", link.seconds);
  };
  const action = (link: AgentLink) =>
    link.kind === "lesson" ? (link.seconds ? t("link.studyAt", { time: clock(link.seconds * 1000) }) : t("agent.study")) : t(link.kind === "path" ? "link.openPath" : "link.openDraft");
  return (
    <View className="gap-1.5">
      {links.map((link, i) => link.kind === "course" ? (
        <CourseLink key={link.courseId} link={link} go={go} />
      ) : (
        <LinkCard key={i} icon={LINK_ICON[link.kind]} title={link.title} subtitle={link.subtitle} action={action(link)} onPress={() => go(target(link))} />
      ))}
    </View>
  );
}

type CardState = "open" | "busy" | "saved" | "dismissed" | "failed" | "expired" | "closed";

function fromStatus(status: PendingActionStatus | undefined, loading: boolean): CardState {
  if (loading || status === "APPROVED" || status === "EXECUTING") return "busy";
  if (status === "EXECUTED") return "saved";
  if (status === "REJECTED") return "dismissed";
  if (status === "EXPIRED") return "expired";
  return status === "FAILED" ? "closed" : "open";
}

/** Approve or reject a proposal in place; a card replayed from history starts from the action's current status. */
function useDecision(action: ProposedAction, onSaved: () => void) {
  const queryClient = useQueryClient();
  const key = assistantKeys.pendingAction(action.id);
  const { data: status, isPending } = usePendingActionStatus(action.id);
  const [local, setLocal] = useState<CardState | null>(null);
  const settled = fromStatus(status, isPending);
  const [version, setVersion] = useState(action.version);

  async function decide(save: boolean) {
    setLocal("busy");
    try {
      const done = save ? await AssistantApi.approve(action.id, version) : await AssistantApi.reject(action.id, version);
      queryClient.setQueryData(key, done);
      if (done.status === "PENDING") {
        setVersion(done.version);
        setLocal("failed");
        return;
      }
      applyAgentChanges(queryClient, done.changed ?? []);
      setLocal(!save ? "dismissed" : done.status === "EXECUTED" ? "saved" : "closed");
      if (save && done.status === "EXECUTED") onSaved();
    } catch {
      setLocal("failed");
      // decided elsewhere meanwhile (409): show what it became instead of offering the buttons again
      void queryClient.invalidateQueries({ queryKey: key });
    }
  }

  const state = local === "failed" && settled !== "open" && settled !== "busy" ? settled : (local ?? settled);
  return { state, decide };
}

/** What a closed card says instead of its buttons, or null while it can still be decided. */
function ClosedNote({ state }: { state: CardState }) {
  const { t } = useTranslation("assistant");
  if (state === "expired") return <Text className="font-sans-semibold text-xs text-fg-subtle">{t("decided.expired")}</Text>;
  if (state === "closed") return <Text className="font-sans-semibold text-xs text-bad">{t("decided.failed")}</Text>;
  return null;
}

function ProposalShell({ icon: L, kicker, children }: { icon: LucideIcon; kicker: string; children: React.ReactNode }) {
  return (
    <View className="gap-2 rounded-xl border bg-surface p-3.5" style={{ borderColor: "rgba(124,58,237,0.3)" }}>
      <View className="flex-row items-center gap-1.5">
        <L size={14} color={colors.ai} />
        <Text className="font-sans-bold text-xs text-ai">{kicker}</Text>
      </View>
      {children}
    </View>
  );
}

function DecisionButtons({ state, approve, dismiss, failed, onApprove, onDismiss }: { state: CardState; approve: string; dismiss: string; failed: string; onApprove: () => void; onDismiss: () => void }) {
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <Button size="sm" icon={Check} label={approve} loading={state === "busy"} onPress={onApprove} />
      <Button size="sm" variant="ghost" label={dismiss} disabled={state === "busy"} onPress={onDismiss} />
      {state === "failed" ? <Text className="font-sans-semibold text-xs text-bad">{failed}</Text> : null}
    </View>
  );
}

/** "Ghi nhớ điều này?": approving stores the memory (memory.save), dismissing rejects it. */
function MemoryCard({ action }: { action: ProposedAction }) {
  const { t } = useTranslation("assistant");
  const queryClient = useQueryClient();
  const { state, decide } = useDecision(action, () => void queryClient.invalidateQueries({ queryKey: assistantKeys.memories }));
  const text = typeof action.preview.text === "string" ? action.preview.text : "";
  return (
    <ProposalShell icon={Brain} kicker={t("memory.kicker")}>
      <Text className="font-sans-bold text-sm leading-snug">{text}</Text>
      {state === "saved" ? (
        <Text className="font-sans-semibold text-xs text-ok-strong">{t("memory.saved")}</Text>
      ) : state === "dismissed" ? (
        <Text className="font-sans-semibold text-xs text-fg-subtle">{t("memory.dismissed")}</Text>
      ) : state === "expired" || state === "closed" ? (
        <ClosedNote state={state} />
      ) : (
        <DecisionButtons state={state} approve={t("memory.save")} dismiss={t("memory.dismiss")} failed={t("memory.failed")} onApprove={() => void decide(true)} onDismiss={() => void decide(false)} />
      )}
    </ProposalShell>
  );
}

/** A new study plan, approved or dismissed right here; approving replaces the current plan (study_plan.replace). */
function StudyPlanCard({ action, go }: { action: ProposedAction; go: Go }) {
  const { t } = useTranslation("assistant");
  const queryClient = useQueryClient();
  const { state, decide } = useDecision(action, () => {
    void invalidateRoots(queryClient, planRoots);
  });
  const preview = action.preview as unknown as StudyPlanChangePreview;
  return (
    <ProposalShell icon={CalendarDays} kicker={t("studyPlan.kicker")}>
      {preview.current ? <PlanSide label={t("studyPlan.current")} side={preview.current} muted /> : null}
      <PlanSide label={preview.current ? t("studyPlan.proposed") : t("studyPlan.first")} side={preview.proposed} />
      {preview.resetsBaseline ? (
        <View className="flex-row items-start gap-1.5 rounded-lg bg-warn-subtle px-2 py-1.5">
          <TriangleAlert size={14} color={colors.warn} />
          <Text className="flex-1 font-sans-bold text-xs leading-snug text-warn-strong">{t("studyPlan.resets")}</Text>
        </View>
      ) : null}
      {state === "saved" ? (
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="font-sans-semibold text-xs text-ok-strong">{t("studyPlan.saved")}</Text>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => go("/")} className="min-h-9 justify-center">
            <Text className="font-sans-semibold text-xs text-brand">{t("studyPlan.openWeek")}</Text>
          </Pressable>
        </View>
      ) : state === "dismissed" ? (
        <Text className="font-sans-semibold text-xs text-fg-subtle">{t("studyPlan.dismissed")}</Text>
      ) : state === "expired" || state === "closed" ? (
        <ClosedNote state={state} />
      ) : (
        <DecisionButtons state={state} approve={t("studyPlan.approve")} dismiss={t("studyPlan.dismiss")} failed={t("studyPlan.failed")} onApprove={() => void decide(true)} onDismiss={() => void decide(false)} />
      )}
    </ProposalShell>
  );
}

function PlanSide({ label, side, muted }: { label: string; side: StudyPlanSide; muted?: boolean }) {
  const { t } = useTranslation("assistant");
  const days = t("studyPlan.days", { returnObjects: true }) as string[];
  const what = side.source === "PATH"
    ? side.pathTitle ? t("studyPlan.path", { title: side.pathTitle }) : t("studyPlan.activePath")
    : side.courses.map((c) => c.title ?? c.courseId).join(" · ");
  const when = [side.freeDays.map((d) => days[d - 1] ?? d).join(", "), side.minutesPerDay !== null ? t("studyPlan.minutes", { count: side.minutesPerDay }) : null].filter(Boolean).join(" · ");
  const [y, m, d] = (side.finishDate ?? "").split("-");
  return (
    <View className={`gap-0.5 rounded-lg px-2.5 py-2 ${muted ? "bg-soft" : "bg-surface"}`}>
      <Text className="font-sans-bold text-[11px] uppercase tracking-wide text-fg-subtle">{label}</Text>
      {what ? <Text className="font-sans-extrabold text-[13px] leading-snug">{what}</Text> : null}
      {when ? <Text className="font-sans-semibold text-xs text-fg-muted">{when}</Text> : null}
      {side.finishDate ? <Text className="font-sans-semibold text-xs text-fg-muted">{t("studyPlan.finish", { date: d && m && y ? `${d}/${m}/${y}` : side.finishDate })}</Text> : null}
    </View>
  );
}

/** Nothing is saved yet: the learner reviews and approves the path draft on its own screen. */
function ProposedCard({ action, sessionId, go }: { action: ProposedAction; sessionId: string | null; go: Go }) {
  const { t } = useTranslation("assistant");
  const title = typeof action.preview.title === "string" ? action.preview.title : t("proposal.untitled");
  // the card is older than the draft: it fills, is saved or is dropped after this turn
  const now = usePendingAction(action.id).data;
  const preview = now?.preview ?? action.preview;
  const saved = now?.status === "EXECUTED" && typeof now.result?.learningPathId === "string" ? now.result.learningPathId : null;
  const gone = now?.status === "REJECTED" || now?.status === "EXPIRED";
  const lessons = typeof preview.lessonCount === "number" ? preview.lessonCount : null;
  const phases = Array.isArray(preview.outline) ? preview.outline.length : null;
  return (
    <ProposalShell icon={Route} kicker={t(saved ? "proposal.saved" : gone ? "proposal.gone" : "proposal.kicker")}>
      <Text className="font-sans-extrabold text-sm leading-snug">{title}</Text>
      {phases !== null ? (
        <Text className="font-sans-semibold text-xs text-fg-muted">{t("proposal.building", { count: phases })}</Text>
      ) : lessons !== null ? (
        <Text className="font-sans-semibold text-xs text-fg-muted">{t("proposal.lessons", { count: lessons })}</Text>
      ) : null}
      {saved || (sessionId && !gone) ? (
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => go(saved ? `/paths/${encodeURIComponent(saved)}` : `/paths/draft/${encodeURIComponent(sessionId ?? "")}`)} className="min-h-9 self-start justify-center">
          <Text className="font-sans-extrabold text-[13px] text-brand">{t(saved ? "link.openPath" : "proposal.open")}</Text>
        </Pressable>
      ) : null}
    </ProposalShell>
  );
}

const REASONS: AnswerReportReason[] = ["WRONG_CONTENT", "WRONG_CITATION", "NOT_WHAT_I_ASKED", "OTHER"];

/** "Báo sai" under a finished answer: a reason and an optional note; sending again replaces the report. */
function ReportAnswer({ turnId }: { turnId: string }) {
  const { t } = useTranslation("assistant");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<AnswerReportReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");

  async function submit() {
    if (!reason) return;
    setState("busy");
    try {
      await AssistantApi.reportTurn(turnId, { reason, ...(note.trim() ? { note: note.trim() } : {}) });
      setState("sent");
      setOpen(false);
    } catch {
      setState("failed");
    }
  }

  if (!open) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} className="min-h-9 flex-row items-center gap-1 self-start">
        <Flag size={12} color={state === "sent" ? colors.okStrong : colors.fgSubtle} />
        <Text className={`font-sans-bold text-xs ${state === "sent" ? "text-ok-strong" : "text-fg-subtle"}`}>{state === "sent" ? t("report.sent") : t("report.action")}</Text>
      </Pressable>
    );
  }
  return (
    <View className="mt-1 w-full gap-1.5 rounded-xl border border-line bg-canvas p-2.5">
      <Text className="font-sans-extrabold text-xs">{t("report.title")}</Text>
      {REASONS.map((value) => (
        <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: reason === value }} onPress={() => setReason(value)} className="min-h-10 flex-row items-center gap-2.5">
          <View className={`size-4 items-center justify-center rounded-full border-2 ${reason === value ? "border-brand" : "border-line-strong"}`}>
            {reason === value ? <View className="size-2 rounded-full bg-brand" /> : null}
          </View>
          <Text className="flex-1 font-sans-semibold text-[13px]">{t(`report.reasons.${value}`)}</Text>
        </Pressable>
      ))}
      <TextInput
        value={note}
        onChangeText={setNote}
        maxLength={500}
        multiline
        placeholder={t("report.note")}
        accessibilityLabel={t("report.note")}
        placeholderTextColor={colors.fgSubtle}
        className="min-h-16 rounded-lg border border-line-strong bg-surface p-2 font-sans text-[13px] text-fg"
      />
      {state === "failed" ? <Text className="font-sans-bold text-xs text-bad">{t("report.failed")}</Text> : null}
      <View className="flex-row gap-2">
        <Button size="sm" label={t("report.send")} loading={state === "busy"} disabled={!reason} onPress={() => void submit()} />
        <Button size="sm" variant="ghost" label={t("report.cancel")} onPress={() => setOpen(false)} />
      </View>
    </View>
  );
}
