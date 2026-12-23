import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { applyStep, followStream, historyView, visibleTurns, withLink, type TurnStep } from "@/shared/api/assistant-stream";
import { toApiError } from "@/shared/api/errors";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type {
  AgentLink, AssistantCompaction, AssistantContextRef, AssistantContextUsage, AssistantEvent, AssistantPageContext, AssistantPlacement, AssistantTurn,
  LessonSuggestion, ProposedAction, TutorMode,
} from "@/shared/types";
import { applyAgentChanges } from "./changes";
import { assistantKeys } from "./queries";
import { resumeAssistantTurn, streamAssistantTurn } from "./sse-native";

export type { TurnStep } from "@/shared/api/assistant-stream";

export interface TurnProblem {
  retryAllowed?: boolean;
  code: string;
  detail: string;
}

export interface TurnView {
  key: string;
  /** The server's id of the turn, which a report of the answer refers to; set once the stream opens. */
  turnId?: string;
  retryOfTurnId?: string | null;
  sourceWindow?: { first?: string; last?: string; truncated: boolean };
  request?: Omit<Parameters<typeof streamAssistantTurn>[0], "onEvent" | "signal">;
  message: string;
  text: string;
  plan: string[];
  steps: TurnStep[];
  actions: ProposedAction[];
  /** The coach's "open this lesson next" button; the latest suggestion of the turn wins. */
  lesson: LessonSuggestion | null;
  /** Places the agent offers to open; it never navigates by itself. */
  links: AgentLink[];
  phase: "streaming" | "done" | "stopped" | "failed";
  problem: TurnProblem | null;
  /** The lesson position the turn was asked at, for the step wording. */
  positionMs?: number;
}

/** Problems that stop the panel itself, not one turn: the composer goes off until they clear. */
export const BLOCKING_CODES = new Set(["QUOTA_EXCEEDED", "FEATURE_NOT_ENTITLED", "ENTITLEMENT_PROJECTION_STALE", "AI_POLICY_NOT_ACCEPTED"]);

const LEAVE = "leave";

type OnEvent = (event: AssistantEvent, seq?: number) => void;

interface UseAssistantTurn {
  placement: AssistantPlacement;
  /** Read when a turn is sent, so the player's position is the one the question was asked at. */
  context?: () => AssistantPageContext;
  /** A turn ended with an answer. */
  onDone?: (turn: TurnView) => void;
}

/**
 * One assistant turn at a time over SSE, plus the session's earlier turns when history is opened. A turn runs on the
 * server whatever the client does: leaving only stops following it, "Dừng" stops it.
 */
export function useAssistantTurn({ placement, context, onDone }: UseAssistantTurn) {
  const queryClient = useQueryClient();
  const [turns, setTurns] = useState<TurnView[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const opening = useRef(0);
  const [blocked, setBlocked] = useState<TurnProblem | null>(null);
  // how full the model's window is, and the summary a compacted conversation keeps (shown as a divider)
  const [contextUsage, setContextUsage] = useState<AssistantContextUsage | null>(null);
  const [compaction, setCompaction] = useState<AssistantCompaction | null>(null);
  const abort = useRef<AbortController | null>(null);
  // the server's id of the turn this view follows, for "Dừng"
  const stopRequested = useRef(false);
  const following = useRef<string | null>(null);
  const latest = useRef({ context, onDone, sessionId });
  useEffect(() => {
    latest.current = { context, onDone, sessionId };
  }, [context, onDone, sessionId]);

  useEffect(() => () => abort.current?.abort(LEAVE), []);

  /** Follows one turn to its end: `open` starts reading it (a new turn, or a resume); a dropped stream is resumed. */
  const follow = useCallback(
    async (initial: TurnView, open: (signal: AbortSignal, onEvent: OnEvent) => Promise<void>): Promise<TurnView> => {
      const controller = new AbortController();
      abort.current = controller;
      following.current = initial.turnId ?? null;
      stopRequested.current = false;
      const viewKey = initial.key;
      // the turn is built here and copied into state, so `finally` reads its real phase without waiting for a render
      let current = initial;
      const patch = (fn: (turn: TurnView) => TurnView) => {
        current = fn(current);
        const snapshot = current;
        setTurns((all) => all.map((turn) => (turn.key === viewKey ? snapshot : turn)));
      };
      const failRunning = (steps: TurnStep[]) => steps.map((step): TurnStep => (step.status === "run" ? { ...step, status: "error" } : step));
      setRunning(true);
      setBlocked(null);

      const onEvent: OnEvent = (event) => {
        if (controller.signal.aborted) return;
        switch (event.event) {
          case "session":
            setSessionId(event.data.sessionId);
            patch((turn) => ({ ...turn, turnId: event.data.turnId }));
            following.current = event.data.turnId;
            if (stopRequested.current) void AssistantApi.cancelTurn(event.data.turnId).catch(() => undefined);
            return;
          case "plan":
            patch((turn) => ({ ...turn, plan: event.data.steps }));
            return;
          case "tool_start":
          case "tool_result":
            patch((turn) => ({ ...turn, steps: applyStep(turn.steps, event) }));
            return;
          case "source_window":
            patch((turn) => ({ ...turn, sourceWindow: event.data }));
            return;
          case "text_delta":
            patch((turn) => ({ ...turn, text: turn.text + event.data.delta }));
            return;
          case "text_reset":
            patch((turn) => ({ ...turn, text: "" }));
            return;
          case "action_required":
            patch((turn) => ({ ...turn, actions: [...turn.actions, event.data.pendingAction] }));
            return;
          case "lesson_suggestion":
            patch((turn) => ({ ...turn, lesson: event.data }));
            return;
          case "link":
            patch((turn) => ({ ...turn, links: withLink(turn.links, event.data) }));
            return;
          case "changed":
            applyAgentChanges(queryClient, event.data.changes);
            return;
          case "compacted":
            setCompaction(event.data);
            setContextUsage({ tokens: event.data.contextTokens, limit: event.data.contextLimit, warnAt: event.data.warnAt, compactAt: event.data.compactAt });
            return;
          case "done":
            if (event.data.context) setContextUsage(event.data.context);
            patch((turn) => ({ ...turn, text: event.data.answer || turn.text, phase: "done" }));
            return;
          case "error":
            if (event.data.code === "CANCELLED") {
              patch((turn) => ({ ...turn, phase: "stopped", steps: failRunning(turn.steps) }));
              return;
            }
            if (BLOCKING_CODES.has(event.data.code)) setBlocked({ code: event.data.code, detail: event.data.detail });
            patch((turn) => ({ ...turn, phase: "failed", problem: event.data, steps: failRunning(turn.steps) }));
            return;
          default:
            return;
        }
      };

      try {
        await followStream({
          signal: controller.signal, open, resume: resumeAssistantTurn, snapshot: AssistantApi.snapshot,
          current: () => current, onEvent, reconnecting: setReconnecting,
          reset: (snapshot) => patch(() => ({ ...initial, turnId: snapshot.turnId, text: snapshot.answer })),
        });
      } catch (error) {
        if (controller.signal.aborted) {
          patch((turn) => ({ ...turn, phase: "stopped", steps: failRunning(turn.steps) }));
        } else {
          const apiError = toApiError(error);
          const problem = { code: apiError?.code ?? "AGENT_EXECUTION_FAILED", detail: apiError?.body?.detail ?? "" };
          if (BLOCKING_CODES.has(problem.code)) setBlocked(problem);
          patch((turn) => ({ ...turn, phase: "failed", problem }));
        }
      } finally {
        if (abort.current === controller) {
          abort.current = null;
          setReconnecting(false);
          setRunning(false);
        }
        // the stream can close for good without done or error: the turn is then failed, not left spinning
        if (current.phase === "streaming") patch((turn) => ({ ...turn, phase: "failed", problem: { code: "AGENT_EXECUTION_FAILED", detail: "" }, steps: failRunning(turn.steps) }));
        void queryClient.invalidateQueries({ queryKey: assistantKeys.usage });
        if (current.turnId && following.current === current.turnId) following.current = null;
        if (current.phase === "done") latest.current.onDone?.(current);
      }
      return current;
    },
    [queryClient],
  );

  const send = useCallback(
    async (message: string, mode?: TutorMode | null, attachments?: AssistantContextRef[], withPage = true) => {
      const text = message.trim();
      if (!text || abort.current) return undefined;
      opening.current++;
      const idempotencyKey = newIdempotencyKey();
      const page = latest.current.context?.();
      const pageContext = withPage ? page : undefined;
      const request = { message: text, placement, sessionId: latest.current.sessionId, context: pageContext,
        scopeCourseId: page?.courseId,
        scopeObjectId: placement === "lab_player" ? page?.lessonId : undefined,
        // the server takes a tutor mode from the lesson player only
        mode: placement === "lesson_player" ? mode ?? undefined : undefined, attachments, idempotencyKey };
      const initial: TurnView = { request, key: idempotencyKey, message: text, text: "", plan: [], steps: [], actions: [], lesson: null, links: [], phase: "streaming", problem: null, positionMs: pageContext?.positionMs };
      setTurns((all) => [...all, initial]);
      return follow(initial, (signal, onEvent) =>
        streamAssistantTurn({ ...request, signal, onEvent }),
      );
    },
    [follow, placement],
  );

  const retry = useCallback((failed: TurnView) => {
    if (abort.current || !failed.request || !failed.turnId || !latest.current.sessionId ||
        failed.request.placement !== placement || failed.phase !== "failed" ||
        !failed.problem?.retryAllowed) return;
    const key = newIdempotencyKey();
    const request = { ...failed.request, idempotencyKey: key, sessionId: latest.current.sessionId, retryOfTurnId: failed.turnId };
    opening.current++;
    const initial: TurnView = { key, request, retryOfTurnId: failed.turnId, message: request.message, text: "", plan: [], steps: [], actions: [],
      lesson: null, links: [], phase: "streaming", problem: null, positionMs: failed.positionMs };
    setTurns((all) => [...all, initial]);
    void follow(initial, (signal, onEvent) => streamAssistantTurn({ ...request, signal, onEvent }));
  }, [follow, placement]);

  /** Stop the turn on the server, not only here: leaving the screen no longer stops it. */
  const stop = useCallback(() => {
    stopRequested.current = true;
    // Only a terminal event decides whether cancellation or completion won.
    if (following.current) void AssistantApi.cancelTurn(following.current).catch(() => undefined);
  }, []);

  /** Open an earlier conversation; new turns continue it, and a turn still running there is followed again. */
  const openSession = useCallback(async (id: string, courseId?: string, signal?: AbortSignal) => {
    const generation = ++opening.current;
    const { session, turns: past } = await AssistantApi.sessionTurns(id, { signal });
    if (signal?.aborted || generation !== opening.current) return;
    if (session.persona !== "learner" || (courseId && session.courseId !== courseId)) throw new Error("Wrong session scope");
    if (placement === "lab_player" && session.scopeId !== latest.current.context?.().lessonId) {
      throw new Error("Wrong lab scope");
    }
    abort.current?.abort(LEAVE);
    abort.current = null;
    setRunning(false);
    setReconnecting(false);
    const last = past.at(-1);
    const runningTurn = last?.status === "RUNNING" ? last : null;
    setSessionId(id);
    setBlocked(null);
    const shown = past.filter((turn) => turn !== runningTurn);
    setTurns(shown.map(fromHistory));
    setContextUsage(session.contextTokens !== null && session.contextLimit !== null ? { tokens: session.contextTokens, limit: session.contextLimit, warnAt: session.warnAt, compactAt: session.compactAt } : null);
    setCompaction(session.summary && session.summaryTurnId
      ? { summary: session.summary, compactedMessages: session.compactedMessages, summaryTurnId: session.summaryTurnId, contextTokens: session.contextTokens ?? 0, contextLimit: session.contextLimit ?? 0 }
      : null);
    if (runningTurn) {
      const view: TurnView = { key: runningTurn.id, turnId: runningTurn.id, retryOfTurnId: runningTurn.retryOfTurnId, message: runningTurn.message, text: "", plan: [], steps: [], actions: [], lesson: null, links: [], phase: "streaming", problem: null };
      setTurns((all) => [...all, view]);
      // from the start of its log: the steps, text and cards so far are replayed, then it streams live
      void follow(view, (signal, onEvent) => resumeAssistantTurn({ turnId: runningTurn.id, after: -1, signal, onEvent }));
    }
  }, [follow, placement]);

  const newSession = useCallback(() => {
    abort.current?.abort(LEAVE);
    opening.current++;
    abort.current = null;
    setRunning(false);
    setReconnecting(false);
    setBlocked(null);
    setSessionId(null);
    setTurns([]);
    setContextUsage(null);
    setCompaction(null);
  }, []);

  /** Fold the earlier turns into a summary now; throws the API error (NOTHING_TO_COMPACT, quota) for the caller. */
  const compact = useCallback(async () => {
    const id = latest.current.sessionId;
    if (!id || abort.current) return;
    const generation = opening.current;
    const result = await AssistantApi.compact(id);
    if (generation !== opening.current || latest.current.sessionId !== id) return;
    setCompaction(result);
    setContextUsage({ tokens: result.contextTokens, limit: result.contextLimit, warnAt: result.warnAt, compactAt: result.compactAt });
    void queryClient.invalidateQueries({ queryKey: assistantKeys.usage });
  }, [queryClient]);

  /** The blocking problem was cleared (policy accepted, plan refreshed): the composer comes back. */
  const clearBlocked = useCallback(() => setBlocked(null), []);

  const thread = useMemo(() => visibleTurns(turns), [turns]);
  return { turns: thread, sessionId, running, reconnecting, blocked, contextUsage, compaction, send, retry, stop, openSession, newSession, compact, clearBlocked };
}

function fromHistory(turn: AssistantTurn): TurnView {
  return historyView(turn);
}
