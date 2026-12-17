import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FlatList, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { toApiError } from "@/shared/api/errors";
import type { AssistantPageContext, AssistantPlacement, TutorMode } from "@/shared/types";
import { quickAsksFor, variantFor, type QuickAsk } from "./asks";
import { useAcceptAiPolicy, useAssistantCapabilities, useAssistantPolicy, useAssistantSessions, useAssistantUsage } from "./queries";
import { BLOCKING_CODES, useAssistantTurn, type TurnView } from "./useAssistantTurn";

// the strip offers "Tóm gọn" from here; the server compacts by itself at 85%
export const NEAR_FULL = 75;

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
  const sessions = useAssistantSessions(history, variant === "tutor" ? placement : undefined);
  const [input, setInput] = useState(initialQuestion ?? "");
  const [mode, setMode] = useState<TutorMode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [meterMenu, setMeterMenu] = useState(false);
  const [policyFailed, setPolicyFailed] = useState(false);
  const listRef = useRef<FlatList<TurnView>>(null);
  const stickRef = useRef(true);
  const seenRef = useRef("");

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

  // a failed question goes back into the composer, so Thử lại or an edit can resend it
  useEffect(() => {
    if (last?.phase === "failed" && last.key !== seenRef.current) {
      seenRef.current = last.key;
      setInput((current) => current || last.message);
    }
  }, [last]);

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
    setHistory(false);
    setMode(null);
    turn.newSession();
  }

  async function pick(id: string) {
    setHistory(false);
    try {
      await turn.openSession(id);
    } catch {
      setNotice(tm("history.openFailed"));
    }
  }

  const { openSession } = turn;
  useEffect(() => {
    if (openSessionId) void openSession(openSessionId).catch(() => setNotice(tm("history.openFailed")));
    // once per conversation id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSessionId, openSession]);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    stickRef.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
  }

  return { variant, turn, capabilities, policy, acceptPolicy, usage, history, setHistory, sessions, input, setInput, mode, setMode, notice, meterMenu, setMeterMenu, policyFailed, setPolicyFailed, listRef, stickRef, last, needsPolicy, asks, blockedCode, quota, composerOff, failed, pct, placeholder, empty, go, send, sendAsk, compact, startNew, pick, onScroll, compaction: turn.compaction };
}

export type ChatController = ReturnType<typeof useChatController>;
