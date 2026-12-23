import { readFrame } from "@/shared/api/assistant-stream";
import { fetch } from "expo/fetch";
import { freshAccessToken } from "@/features/auth";
import { ApiError, type ProblemDetail } from "@/shared/api/errors";
import { readEventStream } from "@/shared/api/sse";
import { env } from "@/shared/config/env";
import type { AssistantContextRef, AssistantEvent, AssistantPageContext, AssistantPlacement, TutorMode } from "@/shared/types";

const BASE = "/api/v1/assistant";

type OnEvent = (event: AssistantEvent, seq?: number) => void;

/**
 * React Native's global fetch cannot read a streamed body, so the turn goes through expo/fetch. Same contract as
 * the web's streamAssistantTurn: a refusal before the stream opens is an ApiError, a failure after it an `error` event.
 */
export async function streamAssistantTurn(params: {
  message: string;
  placement: AssistantPlacement;
  sessionId?: string | null;
  context?: AssistantPageContext;
  mode?: TutorMode;
  attachments?: AssistantContextRef[];
  idempotencyKey: string;
  retryOfTurnId?: string;
  scopeObjectId?: string;
  scopeCourseId?: string;
  signal?: AbortSignal;
  onEvent: OnEvent;
}) {
  const token = await freshAccessToken();
  const res = await fetch(`${env.apiUrl}${BASE}/chat`, {
    method: "POST",
    signal: params.signal,
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      "Idempotency-Key": params.idempotencyKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      message: params.message,
      placement: params.placement,
      sessionId: params.sessionId ?? null,
      context: { ...params.context, platform: "mobile" },
      clientRequestId: params.idempotencyKey,
      retryOfTurnId: params.retryOfTurnId,
      scopeObjectId: params.scopeObjectId,
      scopeCourseId: params.scopeCourseId,
      ...(params.mode ? { mode: params.mode } : {}),
      ...(params.attachments?.length ? { attachments: params.attachments } : {}),
    }),
  });
  await readTurn(res, params.onEvent);
}

/** The turn's events after `after` (the last seq seen), then live ones until it ends: how a dropped stream catches up. */
export async function resumeAssistantTurn(params: { turnId: string; after: number; signal?: AbortSignal; onEvent: OnEvent }) {
  const token = await freshAccessToken();
  const res = await fetch(`${env.apiUrl}${BASE}/turns/${encodeURIComponent(params.turnId)}/events?after=${params.after}`, {
    signal: params.signal,
    headers: { Accept: "text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  await readTurn(res, params.onEvent, params.turnId);
}

async function readTurn(res: Awaited<ReturnType<typeof fetch>>, onEvent: OnEvent, expected?: string) {
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as ProblemDetail;
    throw new ApiError(res.status, body);
  }
  const stream = res.body as unknown as ReadableStream<Uint8Array>;
  await readEventStream(stream, (event, data, id) => {
    const frame = readFrame(event, data, id);
    expected ??= frame.turnId;
    if (frame.turnId !== expected) throw new Error("Unexpected assistant turn");
    onEvent(frame.event, frame.seq);
  });
}
