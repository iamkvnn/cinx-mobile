import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FlatList, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { selectUserId, useAuthStore } from "@/features/auth";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import type { AssistantPageContext, AssistantPlacement, TutorMode } from "@/shared/types";
import { quickAsksFor, variantFor, type QuickAsk } from "./asks";
import { useAcceptAiPolicy, useAssistantCapabilities, useAssistantPolicy, useAssistantSessions, useAssistantUsage } from "./queries";
import { BLOCKING_CODES, useAssistantTurn, type TurnView } from "./useAssistantTurn";

// the strip offers "Tóm gọn" from here; the server compacts by itself at 85%
export const NEAR_FULL = 75;

// Only the selection survives navigating away. Conversation contents stay on the server.
const lastSessions = new Map<string, string>();

interface Options {
  placement: AssistantPlacement;
  context?: () => AssistantPageContext;
  onNavigate?: () => void;
  openSessionId?: string;
  initialQuestion?: string;
}

/**
 * The conversation's state and actions: the turn stream, what the server allows (policy, credits, plan), the composer's
 * input and mode, history, and the derived flags the thread, the composer and the refusals read.
 */
export function useChatController({ placement, context, onNavigate, openSessionId, initialQuestion }: Options) {
  const { t } = useTranslation("assistant");
  const { t: tm } = useTranslation("mAssistant");
  const router = useRouter();
  const variant = variantFor(placement);
  const turn = useAssistantTurn({ placement, context });
  const capabilities = useAssistantCapabilities(placement);
  const policy = useAssistantPolicy();
  const acceptPolicy = useAcceptAiPolicy();
  const usage = useAssistantUsage();
  const [history, setHistory] = useState(false);
  const userId = useAuthStore(selectUserId);
  const courseId = placement === "lesson_player" ? context?.().courseId : undefined;
  const scopeId = placement === "lab_player" ? context?.().lessonId : undefined;
  const scope = JSON.stringify([userId, placement, courseId, scopeId]);
  const restore = useRef<AbortController | null>(null);
  const sessions = useAssistantSessions(history, placement, courseId, scopeId);
  const [input, setInput] = useState(initialQuestion ?? "");
  const [mode, setMode] = useState<TutorMode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [meterMenu, setMeterMenu] = useState(false);
  const [policyFailed, setPolicyFailed] = useState(false);
  const listRef = useRef<FlatList<TurnView>>(null);
  const stickRef = useRef(true);

  const last = turn.turns[turn.turns.length - 1];
  const policyAccepted = policy.data?.accepted ?? capabilities.data?.policyAccepted;
  const needsPolicy = policyAccepted === false || turn.blocked?.code === "AI_POLICY_NOT_ACCEPTED";
  const offered = useMemo(() => new Set(capabilities.data?.capabilities.map((c) => c.id) ?? []), [capabilities.data]);
  const asks = quickAsksFor(placement).filter((q) => offered.has(q.capability));
  const blockedCode = turn.blocked && turn.blocked.code !== "AI_POLICY_NOT_ACCEPTED" ? turn.blocked.code : null;
  const quota = blockedCode === "QUOTA_EXCEEDED" || Boolean(usage.data && usage.data.limit !== null && usage.data.used >= usage.data.limit);
  const composerOff = Boolean(blockedCode) || quota || needsPolicy;
  const failed = last?.phase === "failed" && last.problem && !BLOCKING_CODES.has(last.problem.code) ? last : null;
  const pct = turn.contextUsage ? Math.round((turn.contextUsage.tokens / Math.max(1, turn.contextUsage.limit)) * 100) : 0;
  const placeholder = quota ? t("placeholder.quota") : composerOff ? t("placeholder.off") : variant === "tutor" ? t("placeholder.tutor") : t("agent.placeholder");
  const empty = turn.turns.length === 0 && !blockedCode && !quota;

  const go = useCallback(
    (href: string | { pathname: string; params?: Record<string, string> }) => {
      onNavigate?.();
      router.push(href as never);
    },
    [onNavigate, router],
  );

  function send(text: string, withMode: TutorMode | null = mode) {
    if (composerOff || turn.running || !text.trim()) return;
    setInput("");
    setNotice(null);
    stickRef.current = true;
    void turn.send(text, withMode);
  }

  // a mode ask switches the mode on for this and later messages; a plain ask switches it off
  function sendAsk(q: QuickAsk) {
    if (composerOff || turn.running) return;
    setMode(q.mode ?? null);
    send(t(`asks.${q.key}.text`), q.mode ?? null);
  }

  async function compact() {
    try {
      await turn.compact();
    } catch (error) {
      setNotice(toApiError(error)?.code === "NOTHING_TO_COMPACT" ? t("agent.nothingToCompact") : t("agent.compactFailed"));
    }
  }

  function startNew() {
    restore.current?.abort();
    lastSessions.delete(scope);
    setHistory(false);
    setMode(null);
    turn.newSession();
  }

  async function pick(id: string) {
    setHistory(false);
    try {
      restore.current?.abort();
      await turn.openSession(id, courseId);
    } catch {
      setNotice(tm("history.openFailed"));
    }
  }

  const { openSession, newSession, sessionId, running } = turn;
  const activeScope = useRef(scope);
  useEffect(() => {
    if (scope !== activeScope.current) {
      newSession();
      activeScope.current = scope;
    }
    const controller = new AbortController();
    restore.current = controller;
    const { signal } = controller;
    const resume = async () => {
      if (openSessionId) return openSession(openSessionId, courseId, signal);
      if (initialQuestion) return;
      const saved = lastSessions.get(scope);
      if (saved) {
        try {
          return await openSession(saved, courseId, signal);
        } catch (error) {
          if (signal.aborted || toApiError(error)?.status !== 404) throw error;
          lastSessions.delete(scope);
        }
      }
      const { items } = await AssistantApi.sessions({ placement, courseId, scopeId, limit: 1, signal });
      if (!signal.aborted && items[0]) await openSession(items[0].id, courseId, signal);
    };
    void resume().catch(() => { if (!signal.aborted) setNotice(tm("history.openFailed")); });
    return () => controller.abort();
  }, [scope, placement, courseId, scopeId, openSessionId, initialQuestion, newSession, openSession, tm]);

  useEffect(() => {
    if (running) restore.current?.abort();
    if (sessionId) lastSessions.set(scope, sessionId);
    // Only record actual selection changes, never copy the old id across scopes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, running]);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    stickRef.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
  }

  return { variant, turn, capabilities, policy, acceptPolicy, usage, history, setHistory, sessions, input, setInput, mode, setMode, notice, meterMenu, setMeterMenu, policyFailed, setPolicyFailed, listRef, stickRef, last, needsPolicy, asks, blockedCode, quota, composerOff, failed, pct, placeholder, empty, go, send, sendAsk, compact, startNew, pick, onScroll, compaction: turn.compaction };
}

export type ChatController = ReturnType<typeof useChatController>;
