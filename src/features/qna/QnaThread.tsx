import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronDown, ChevronUp, Flag, Reply, Send, ThumbsUp, Trash } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, View } from "react-native";
import { agoLabel } from "@/features/notifications/time";
import { TextField } from "@/features/profile/fields";
import { CourseQnAApi } from "@/shared/api/endpoints/social-api";
import type { AnswerDto, QuestionDto } from "@/shared/types";
import { Badge, Button, Sheet, Skeleton, Text } from "@/shared/ui";
import { Byline, PostAction } from "./qna-bits";
import { qnaKeys } from "@/shared/query/keys";

const OLDEST_FIRST = '{"createdAt":"ASC"}';

export type ReportTarget = { kind: "question" | "answer"; id: string };

/** One question with its answers, each answer's replies, and the box to answer. */
export function QnaThread({ question, courseId, currentUserId, onBack, onQuestion }: { question: QuestionDto; courseId: string; currentUserId: string | null; onBack: () => void; onQuestion: (q: QuestionDto | null) => void }) {
  const { t, i18n } = useTranslation("player");
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [report, setReport] = useState<ReportTarget | null>(null);
  const answers = useQuery({
    queryKey: qnaKeys.answers(courseId, question.id),
    enabled: Boolean(question.id),
    queryFn: async () => (await CourseQnAApi.getAnswersForQuestion(question.id!, { page: 1, size: 50, sort: OLDEST_FIRST })).data ?? [],
  });
  const refresh = () => client.invalidateQueries({ queryKey: qnaKeys.all(courseId) });
  const mine = !!currentUserId && question.userId === currentUserId;

  const upvote = useMutation({
    mutationFn: () => CourseQnAApi.upvoteQuestion(question.id!),
    onSuccess: () => {
      onQuestion({ ...question, hasUpvoted: !question.hasUpvoted, upvoteCount: (question.upvoteCount ?? 0) + (question.hasUpvoted ? -1 : 1) });
      void refresh();
    },
  });
  const answer = useMutation({
    mutationFn: () => CourseQnAApi.createAnswer({ questionId: question.id!, content: text.trim() }),
    onSuccess: () => {
      setText("");
      onQuestion({ ...question, answersCount: (question.answersCount ?? 0) + 1 });
      void refresh();
    },
  });

  function confirmDelete(title: string, run: () => Promise<unknown>, after: () => void) {
    Alert.alert(title, t("qna.confirmText"), [
      { text: t("qna.cancel"), style: "cancel" },
      {
        text: t("qna.delete"),
        style: "destructive",
        onPress: () =>
          run()
            .then(after)
            .catch(() => Alert.alert(t("qna.failed"))),
      },
    ]);
  }

  const list = answers.data ?? [];
  return (
    <View className="gap-4 p-4">
      <View className="flex-row">
        <Button variant="ghost" size="sm" icon={ArrowLeft} label={t("qna.back")} onPress={onBack} className="-ml-2" />
      </View>

      <View className="gap-2">
        <Byline user={question.user} fallback={t("qna.anonymous")} when={agoLabel(t, i18n.language, question.createdAt)} />
        <Text className="font-learn-bold text-xl">{question.title}</Text>
        {question.content ? <Text className="font-sans text-fg-muted">{question.content}</Text> : null}
        <View className="flex-row flex-wrap gap-1">
          <PostAction icon={ThumbsUp} label={t("qna.upvote", { n: question.upvoteCount ?? 0 })} active={Boolean(question.hasUpvoted)} onPress={() => upvote.mutate()} />
          {mine ? (
            <PostAction icon={Trash} label={t("qna.delete")} danger onPress={() => confirmDelete(t("qna.confirmDeleteQ"), () => CourseQnAApi.deleteQuestion(question.id!), () => { onQuestion(null); void refresh(); })} />
          ) : (
            <PostAction icon={Flag} label={t("qna.report")} onPress={() => question.id && setReport({ kind: "question", id: question.id })} />
          )}
        </View>
      </View>

      <Text className="border-t border-line pt-3 font-sans-bold text-xs uppercase text-fg-subtle">{t("qna.answers", { n: answers.data?.length ?? question.answersCount ?? 0 })}</Text>
      {answers.isPending ? (
        <View className="gap-2.5">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-md" />
          ))}
        </View>
      ) : list.length === 0 ? (
        <Text className="font-sans text-sm italic text-fg-subtle">{t("qna.noThread")}</Text>
      ) : (
        <View className="gap-2.5">
          {list.map((a) => (
            <AnswerItem key={a.id} answer={a} question={question} courseId={courseId} currentUserId={currentUserId} onReport={setReport} onChanged={() => void refresh()} confirmDelete={confirmDelete} />
          ))}
        </View>
      )}

      <View className="gap-2 rounded-lg border border-line-strong bg-surface p-2">
        <TextField value={text} onChangeText={setText} placeholder={t("qna.answerPlaceholder")} accessibilityLabel={t("qna.answerPlaceholder")} multiline className="min-h-16 border-0" />
        {answer.isError ? (
          <Text accessibilityRole="alert" className="font-sans px-1 text-sm text-bad-strong">
            {t("qna.failed")}
          </Text>
        ) : null}
        <Button variant="tactile" label={t("qna.answer")} icon={Send} disabled={!text.trim()} loading={answer.isPending} onPress={() => answer.mutate()} />
      </View>

      <ReportSheet target={report} onClose={() => setReport(null)} />
    </View>
  );
}

/** One answer: its votes, the asker's "helped me", its replies on request, and a reply box. */
function AnswerItem({ answer: a, question, courseId, currentUserId, onReport, onChanged, confirmDelete }: {
  answer: AnswerDto;
  question: QuestionDto;
  courseId: string;
  currentUserId: string | null;
  onReport: (target: ReportTarget) => void;
  onChanged: () => void;
  confirmDelete: (title: string, run: () => Promise<unknown>, after: () => void) => void;
}) {
  const { t, i18n } = useTranslation("player");
  const client = useQueryClient();
  const [showReplies, setShowReplies] = useState(false);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [helped, setHelped] = useState(Boolean(a.markedHelpfulByCurrentUser));
  const [voted, setVoted] = useState({ on: Boolean(a.hasUpvoted), count: a.upvoteCount ?? 0 });
  const mine = !!currentUserId && a.userId === currentUserId;
  // the asker tells who helped; a vote is everyone's
  const asker = !!currentUserId && question.userId === currentUserId && !mine;
  const replies = useQuery({
    queryKey: qnaKeys.replies(courseId, a.id),
    enabled: showReplies && Boolean(a.id),
    queryFn: async () => (await CourseQnAApi.getReplies(a.id!, { page: 1, size: 50, sort: OLDEST_FIRST })).data ?? [],
  });
  const count = replies.data?.length ?? a.repliesCount ?? 0;

  const reply = useMutation({
    mutationFn: () => CourseQnAApi.createAnswer({ questionId: question.id!, parentAnswerId: a.id, content: text.trim() }),
    onSuccess: () => {
      setText("");
      setReplying(false);
      setShowReplies(true);
      void client.invalidateQueries({ queryKey: qnaKeys.replies(courseId, a.id) });
      onChanged();
    },
  });

  function vote(target: AnswerDto, after: () => void) {
    if (target.id) void CourseQnAApi.upvoteAnswer(target.id).then(after).catch(() => undefined);
  }

  async function toggleHelpful() {
    if (!a.id) return;
    const on = !helped;
    setHelped(on);
    try {
      await (on ? CourseQnAApi.markAnswerHelpful(a.id) : CourseQnAApi.unmarkAnswerHelpful(a.id));
    } catch {
      setHelped(!on);
      Alert.alert(t("qna.failed"));
    }
  }

  const name = a.user?.name || t("qna.anonymous");
  return (
    <View className={`gap-1.5 rounded-lg p-3.5 ${a.isInstructorAnswer ? "border-l-4 border-ok bg-ok-subtle" : "border border-line bg-surface"}`}>
      <Byline user={a.user} fallback={t("qna.anonymous")} when={agoLabel(t, i18n.language, a.createdAt)}>
        {a.isInstructorAnswer ? <Badge tone="ok" label={t("qna.instructor")} /> : null}
      </Byline>
      <Text className="font-sans text-fg-muted">{a.content}</Text>
      <View className="-ml-2 flex-row flex-wrap">
        <PostAction
          icon={ThumbsUp}
          label={String(voted.count)}
          active={voted.on}
          onPress={() => vote(a, () => { setVoted((v) => ({ on: !v.on, count: v.count + (v.on ? -1 : 1) })); })}
        />
        {asker ? <PostAction icon={Check} label={helped ? t("qna.helpfulOn") : t("qna.helpful")} active={helped} onPress={() => void toggleHelpful()} /> : null}
        <PostAction icon={Reply} label={t("qna.reply")} active={replying} onPress={() => setReplying((r) => !r)} />
        {count > 0 ? <PostAction icon={showReplies ? ChevronUp : ChevronDown} label={showReplies ? t("qna.hideReplies") : t("qna.showReplies", { n: count })} onPress={() => setShowReplies((s) => !s)} /> : null}
        {mine ? (
          <PostAction icon={Trash} label={t("qna.delete")} danger onPress={() => confirmDelete(t("qna.confirmDeleteA"), () => CourseQnAApi.deleteAnswer(a.id!), onChanged)} />
        ) : (
          <PostAction icon={Flag} label={t("qna.report")} onPress={() => a.id && onReport({ kind: "answer", id: a.id })} />
        )}
      </View>

      {showReplies ? (
        <View className="gap-3 border-l-2 border-line py-1 pl-3">
          {replies.isPending ? (
            <Skeleton className="h-12 w-full rounded-sm" />
          ) : (
            (replies.data ?? []).map((r) => (
              <View key={r.id} className="gap-1">
                <Byline small user={r.user} fallback={t("qna.anonymous")} when={agoLabel(t, i18n.language, r.createdAt)}>
                  {r.isInstructorAnswer ? <Badge tone="ok" label={t("qna.instructor")} /> : null}
                </Byline>
                <Text className="font-sans text-sm text-fg-muted">{r.content}</Text>
                <View className="-ml-2 flex-row">
                  <PostAction icon={ThumbsUp} label={String(r.upvoteCount ?? 0)} active={Boolean(r.hasUpvoted)} onPress={() => vote(r, () => void replies.refetch())} />
                  {currentUserId && r.userId === currentUserId ? (
                    <PostAction icon={Trash} label={t("qna.delete")} danger onPress={() => confirmDelete(t("qna.confirmDeleteA"), () => CourseQnAApi.deleteAnswer(r.id!), () => { void replies.refetch(); onChanged(); })} />
                  ) : (
                    <PostAction icon={Flag} label={t("qna.report")} onPress={() => r.id && onReport({ kind: "answer", id: r.id })} />
                  )}
                </View>
              </View>
            ))
          )}
        </View>
      ) : null}

      {replying ? (
        <View className="gap-2">
          <TextField value={text} onChangeText={setText} placeholder={t("qna.replyTo", { name })} accessibilityLabel={t("qna.replyTo", { name })} multiline autoFocus className="min-h-16" />
          <Button label={t("qna.replySend")} icon={Send} disabled={!text.trim()} loading={reply.isPending} onPress={() => reply.mutate()} />
        </View>
      ) : null}
    </View>
  );
}

/** Asks why a question or an answer is reported; learning takes the reason as free text. */
export function ReportSheet({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const { t } = useTranslation("player");
  const [reason, setReason] = useState("");
  const send = useMutation({
    mutationFn: async () => {
      if (!target) return;
      const body = { reason: reason.trim() };
      if (target.kind === "question") await CourseQnAApi.reportQuestion(target.id, body);
      else await CourseQnAApi.reportAnswer(target.id, body);
    },
    onSuccess: () => {
      setReason("");
      onClose();
      Alert.alert(t("qna.reported"));
    },
  });
  return (
    <Sheet open={target !== null} onClose={onClose} title={t("qna.reportTitle")}>
      <View className="gap-3 p-4">
        <Text className="font-sans text-fg-muted">{t("qna.reportText")}</Text>
        <TextField value={reason} onChangeText={setReason} placeholder={t("qna.reportReason")} accessibilityLabel={t("qna.reportReason")} multiline />
        {send.isError ? (
          <Text accessibilityRole="alert" className="font-sans text-sm text-bad-strong">
            {t("qna.failed")}
          </Text>
        ) : null}
        <Button label={t("qna.reportSend")} disabled={!reason.trim()} loading={send.isPending} onPress={() => send.mutate()} />
      </View>
    </Sheet>
  );
}

