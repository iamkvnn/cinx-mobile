import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { getErrorMessage } from "@/shared/api/errors";
import type { LearningPathDraftPayload } from "@/shared/types";
import { draftKeys, useInvalidatePaths, type DraftAction } from "./data";
import type { DraftData } from "./draft-data";

/** The draft's edits and its commit: each saves the whole payload (the server answers with the next version), and the problem it leaves. */
export function useDraftActions(sessionId: string, { query, action, payload }: Pick<DraftData, "query" | "action" | "payload">) {
  const { t } = useTranslation("paths");
  const router = useRouter();
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePaths();

  const [title, setTitle] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /** PATCHes the whole payload; the server returns the draft at its next version. */
  async function save(next: LearningPathDraftPayload) {
    if (!action) return;
    setSaving(true);
    setProblem(null);
    try {
      const saved = await AssistantApi.revise<LearningPathDraftPayload>(
        action.id,
        { version: action.version, payload: next },
      );
      queryClient.setQueryData(draftKeys.session(sessionId), saved);
    } catch (error) {
      setProblem(getErrorMessage(error, t("ws.loadFailed")));
      void query.refetch();
    } finally {
      setSaving(false);
    }
  }

  const removeLesson = (lessonId: string) =>
    payload &&
    save({
      ...payload,
      items: payload.items.filter((i) => i.lessonId !== lessonId),
    });
  const removeCourse = (courseId: string) =>
    payload &&
    save({
      ...payload,
      items: payload.items.filter((i) => i.courseId !== courseId),
    });
  const rename = () => {
    const next = (title ?? "").trim();
    setTitle(null);
    if (payload && next && next !== payload.title)
      void save({ ...payload, title: next });
  };

  async function commit(target: DraftAction) {
    setCommitting(true);
    setProblem(null);
    try {
      const done = await AssistantApi.approve<LearningPathDraftPayload>(
        target.id,
        target.version,
      );
      if (done.status === "EXECUTED") {
        const pathId =
          typeof done.result?.learningPathId === "string"
            ? done.result.learningPathId
            : null;
        await invalidate();
        router.replace(pathId ? `/paths/${pathId}` : "/paths");
      } else {
        setProblem(t("ws.commit.failedText"));
        void query.refetch();
      }
    } catch (error) {
      setProblem(
        t("ws.commit.failed", {
          reason: getErrorMessage(error, t("ws.commit.failedTitle")),
        }),
      );
      void query.refetch();
    } finally {
      setCommitting(false);
    }
  }

  async function refresh(target: DraftAction) {
    setCommitting(true);
    try {
      await AssistantApi.createDraft({
        type: target.type,
        payload: target.payload,
        sessionId: target.sessionId,
      });
      await query.refetch();
    } catch {
      setProblem(t("ws.createFailed"));
    } finally {
      setCommitting(false);
    }
  }

  return { title, setTitle, saving, committing, problem, removeLesson, removeCourse, rename, commit, refresh };
}

export type DraftActions = ReturnType<typeof useDraftActions>;
