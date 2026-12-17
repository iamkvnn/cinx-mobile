import { useInfiniteQuery } from "@tanstack/react-query";
import {
  Flag,
  Lock,
  MessageSquare,
  MessagesSquare,
  Search,
  SearchX,
  ThumbsUp,
  WifiOff,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, TextInput, View } from "react-native";
import { selectUserId, useAuthStore } from "@/features/auth";
import { agoLabel } from "@/features/notifications/time";
import { CourseQnAApi } from "@/shared/api/endpoints/social-api";
import { toApiError } from "@/shared/api/errors";
import type { QuestionDto } from "@/shared/types";
import {
  Avatar,
  Button,
  colors,
  EmptyState,
  Hairline,
  ListSkeleton,
  Text,
  Chip,
} from "@/shared/ui";
import { PostAction } from "./qna-bits";
import { QnaThread, ReportSheet, type ReportTarget } from "./QnaThread";
import { AskForm } from "./AskForm";

const PAGE = 10;
const SORTS = {
  newest: '{"createdAt":"DESC"}',
  top: '{"upvoteCount":"DESC"}',
} as const;

/**
 * Q&A of a lesson, a tab in the player: the lesson's questions (or the whole course's), search, sort, "waiting for the
 * instructor", asking with similar questions as hints, and a question's thread with its answers.
 */
export function QnaPanel({
  courseId,
  lessonId,
}: {
  courseId: string;
  lessonId?: string;
}) {
  const { t, i18n } = useTranslation(["player", "common", "mEngage"]);
  const userId = useAuthStore(selectUserId) ?? null;
  const [scope, setScope] = useState<"lesson" | "course">(
    lessonId ? "lesson" : "course",
  );
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");
  const [unanswered, setUnanswered] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false);
  // the open question belongs to the lesson it was opened on
  const [open, setOpen] = useState<{ q: QuestionDto; lesson?: string } | null>(
    null,
  );
  const thread = open && open.lesson === lessonId ? open.q : null;
  const [report, setReport] = useState<ReportTarget | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  const scoped = scope === "lesson" && lessonId ? lessonId : undefined;
  const list = useInfiniteQuery({
    queryKey: [
      "qna",
      courseId,
      "list",
      scoped ?? "all",
      sort,
      query,
      unanswered,
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      CourseQnAApi.getQuestions({
        courseId,
        lessonId: scoped,
        page: pageParam,
        size: PAGE,
        query: query || undefined,
        sort: SORTS[sort],
        unanswered: unanswered || undefined,
      }),
    getNextPageParam: (last, _all, page) =>
      page < (last.meta?.totalPages ?? 1) ? page + 1 : undefined,
  });
  const questions = list.data?.pages.flatMap((p) => p.data ?? []) ?? [];
  const filtered = Boolean(query) || unanswered;
  const show = (q: QuestionDto) => setOpen({ q, lesson: lessonId });

  if (thread) {
    return (
      <QnaThread
        key={thread.id}
        question={thread}
        courseId={courseId}
        currentUserId={userId}
        onBack={() => setOpen(null)}
        onQuestion={(q) => {
          setOpen(q ? { q, lesson: lessonId } : null);
          void list.refetch();
        }}
      />
    );
  }

  async function upvote(q: QuestionDto) {
    if (!q.id) return;
    await CourseQnAApi.upvoteQuestion(q.id).catch(() => undefined);
    void list.refetch();
  }

  // learning refuses Q&A to whoever may not study the course, such as a visitor on a preview lesson
  if (toApiError(list.error)?.code === "NOT_ENROLLED_IN_COURSE") {
    return (
      <View className="p-4">
        <EmptyState
          lucide={Lock}
          title={t("qna.lockedTitle")}
          body={t("qna.lockedText")}
        />
      </View>
    );
  }

  return (
    <View className="gap-3 p-4">
      <View className="h-12 flex-row items-center gap-2 rounded-lg border border-line-strong bg-surface px-3">
        <Search size={16} color={colors.fgSubtle} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t("qna.search")}
          placeholderTextColor={colors.fgSubtle}
          accessibilityLabel={t("qna.searchLabel")}
          returnKeyType="search"
          className="h-full flex-1 font-sans text-base text-fg"
        />
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        {lessonId ? (
          <View
            accessibilityLabel={t("qna.scope")}
            className="flex-row rounded-md bg-soft p-0.5"
          >
            {(["lesson", "course"] as const).map((k) => (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityState={{ selected: scope === k }}
                onPress={() => setScope(k)}
                className={`h-8 justify-center rounded-sm px-3 ${scope === k ? "bg-surface" : ""}`}
              >
                <Text
                  className={`font-sans-bold text-sm ${scope === k ? "text-fg" : "text-fg-muted"}`}
                >
                  {k === "lesson" ? t("qna.lesson") : t("qna.course")}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Chip
          label={sort === "newest" ? t("qna.newest") : t("qna.top")}
          onPress={() => setSort(sort === "newest" ? "top" : "newest")}
        />
        <Chip
          label={t("qna.unanswered")}
          selected={unanswered}
          onPress={() => setUnanswered((u) => !u)}
        />
      </View>

      {asking ? (
        <AskForm
          courseId={courseId}
          lessonId={lessonId}
          onCancel={() => setAsking(false)}
          onOpenSimilar={(q) => {
            setAsking(false);
            show(q);
          }}
          onPosted={() => {
            setAsking(false);
            void list.refetch();
          }}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setAsking(true)}
          className="min-h-12 flex-row items-center justify-between gap-3 rounded-lg border-2 border-brand-subtle bg-surface py-2 pl-3.5 pr-2"
        >
          <Text numberOfLines={2} className="font-sans flex-1 text-fg-subtle">
            {lessonId ? t("qna.askTitle") : t("qna.askTitleCourse")}
          </Text>
          <View className="h-9 items-center justify-center rounded-md border-b-4 border-brand-depth bg-brand px-3.5">
            <Text className="font-sans-bold text-sm text-on-brand">
              {t("qna.post")}
            </Text>
          </View>
        </Pressable>
      )}

      {list.isPending ? (
        <ListSkeleton rows={3} />
      ) : list.isError ? (
        <EmptyState
          lucide={WifiOff}
          title={t("qna.loadError")}
          body={t("qna.loadErrorText")}
          action={
            <Button
              variant="secondary"
              label={t("qna.retry")}
              onPress={() => void list.refetch()}
              className="mt-2"
            />
          }
        />
      ) : questions.length === 0 ? (
        filtered ? (
          <EmptyState
            lucide={SearchX}
            title={t("qna.emptyFiltered")}
            body={t("qna.emptyFilteredText")}
            action={
              <Button
                variant="secondary"
                label={t("qna.clearFilters")}
                onPress={() => {
                  setSearch("");
                  setQuery("");
                  setUnanswered(false);
                }}
                className="mt-2"
              />
            }
          />
        ) : (
          <EmptyState
            lucide={MessagesSquare}
            title={t("qna.empty")}
            body={lessonId ? t("qna.emptyText") : t("qna.emptyTextCourse")}
          />
        )
      ) : (
        <View>
          {questions.map((q, i) => (
            <View key={q.id}>
              {/* inset to the text: px-1 + the 40dp avatar + gap-3 */}
              {i > 0 ? <Hairline inset={54} end={3.5} /> : null}
              <QuestionRow
                q={q}
                you={Boolean(userId) && q.userId === userId}
                ago={agoLabel(t, i18n.language, q.createdAt)}
                onOpen={() => show(q)}
                onUpvote={() => void upvote(q)}
                onReport={
                  userId && q.userId !== userId && q.id
                    ? () => setReport({ kind: "question", id: q.id! })
                    : undefined
                }
              />
            </View>
          ))}
          {list.hasNextPage ? (
            <Button
              variant="secondary"
              label={t("qna.more")}
              loading={list.isFetchingNextPage}
              onPress={() => void list.fetchNextPage()}
              className="mt-3"
            />
          ) : null}
        </View>
      )}
      <ReportSheet target={report} onClose={() => setReport(null)} />
    </View>
  );
}

/** One question as the web's row: face and name, the title, two lines of the body, then quiet actions. */
function QuestionRow({
  q,
  ago,
  you,
  onOpen,
  onUpvote,
  onReport,
}: {
  q: QuestionDto;
  ago: string;
  you: boolean;
  onOpen: () => void;
  onUpvote: () => void;
  onReport?: () => void;
}) {
  const { t } = useTranslation("player");
  const name = q.user?.name || t("qna.anonymous");
  return (
    <View className="flex-row gap-3 px-1 py-4">
      <Avatar name={name} size={40} />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="flex-1 font-sans-bold text-sm">
            {you ? t("qna.you") : name}
          </Text>
          <Text className="font-sans-semibold text-xs text-fg-subtle">
            {ago}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onOpen} className="mt-1">
          <Text className="font-sans-bold text-lg leading-snug">{q.title}</Text>
          {q.content ? (
            <Text numberOfLines={2} className="font-sans mt-1 text-fg-muted">
              {q.content}
            </Text>
          ) : null}
        </Pressable>
        <View className="-ml-2 mt-1.5 flex-row flex-wrap items-center">
          <PostAction
            icon={ThumbsUp}
            label={String(q.upvoteCount ?? 0)}
            active={Boolean(q.hasUpvoted)}
            accessibilityLabel={t("qna.upvoteLabel")}
            onPress={onUpvote}
          />
          <PostAction
            icon={MessageSquare}
            label={
              q.answersCount
                ? t("qna.answers", { n: q.answersCount })
                : t("qna.noAnswers")
            }
            onPress={onOpen}
          />
          <View className="flex-1" />
          {onReport ? (
            <PostAction
              icon={Flag}
              label={t("qna.report")}
              onPress={onReport}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}
