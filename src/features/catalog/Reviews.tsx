import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { MessageSquareText, Pencil, RefreshCw, Star } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { selectUserId, useAuthStore } from "@/features/auth";
import { formatDate, formatNumber } from "@/features/cart/format";
import { ReviewApi, SocialStatisticsApi } from "@/shared/api/endpoints/social-api";
import { toApiError } from "@/shared/api/errors";
import type { CourseResponse, PaginatedApiResponse, ReviewResponse } from "@/shared/types";
import { Button, colors, EmptyState, haptic, Skeleton } from "@/shared/ui";
import { notify } from "@/shared/ui/snackbar";
import { Image } from "@/shared/ui/styled";
import { useEnrolledIds } from "./enrolled";
import { ReviewSheet, type ReviewValue } from "./ReviewSheet";
import { courseKeys, reviewKeys } from "@/shared/query/keys";

const PAGE = 10;

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <View accessibilityLabel={`${value}/5`} className="flex-row gap-px">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} color={n <= value ? colors.star : colors.lineStrong} fill={n <= value ? colors.star : "none"} />
      ))}
    </View>
  );
}

function ReviewItem({ review, own, onEdit }: { review: ReviewResponse; own?: boolean; onEdit?: () => void }) {
  const { t } = useTranslation(["course", "mEngage"]);
  const name = review.user?.name || t("course:reviews.anonymous");
  return (
    <View className={`rounded-xl bg-surface px-4 py-4 ${own ? "border-[1.5px] border-brand-subtle" : ""}`}>
      <View className="flex-row items-center gap-2.5">
        {review.user?.avatarUrl ? (
          <Image source={{ uri: review.user.avatarUrl }} className="size-[38px] rounded-full" contentFit="cover" />
        ) : (
          <View className="size-[38px] items-center justify-center rounded-full bg-brand-subtle">
            <RNText className="font-sans-extrabold text-sm text-brand">{name.charAt(0)}</RNText>
          </View>
        )}
        <View className="min-w-0 flex-1">
          <RNText numberOfLines={1} className={`font-sans-extrabold text-sm ${own ? "text-brand" : "text-fg"}`}>
            {own ? t("course:reviews.mine") : name}
          </RNText>
          <RNText className="font-sans-semibold text-xs text-fg-subtle">{formatDate(review.createdAt)}</RNText>
        </View>
        <Stars value={review.rating ?? 0} />
      </View>
      {review.content ? <RNText className="mt-2.5 font-sans text-[14.5px] leading-[22px] text-fg">{review.content}</RNText> : null}
      {review.reply?.content ? (
        <View className="mt-2.5 rounded-xl bg-soft px-3 py-2.5">
          <RNText className="font-sans text-[13.5px] leading-[20px] text-fg-muted">
            <RNText className="font-sans-bold text-fg">{t("course:reviews.replied", { name: review.reply.instructor?.name ?? "" })}</RNText> {review.reply.content}
          </RNText>
        </View>
      ) : null}
      {own && onEdit ? (
        <Pressable accessibilityRole="button" onPress={onEdit} className="mt-3 h-10 flex-row items-center gap-1.5 self-start rounded-full bg-brand-subtle px-4 active:opacity-80">
          <Pencil size={14} color={colors.brand} />
          <RNText className="font-sans-extrabold text-[13px] text-brand">{t("mEngage:review.edit")}</RNText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The invite above the list: five stars to tap, then the sheet opens with that rating. */
function WriteCard({ onWrite }: { onWrite: () => void }) {
  const { t } = useTranslation(["course", "mEngage"]);
  return (
    <View className="gap-1 rounded-xl bg-surface p-4">
      <RNText className="font-sans-extrabold text-base text-fg">{t("course:composer.title")}</RNText>
      <RNText className="font-sans-semibold text-[13px] text-fg-subtle">{t("course:composer.text")}</RNText>
      <Pressable accessibilityRole="button" accessibilityLabel={t("mEngage:review.tapStars")} onPress={onWrite} className="my-1.5 flex-row gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} size={30} color={colors.lineStrong} />
        ))}
      </Pressable>
      <Button variant="tactile" label={t("mEngage:review.write")} onPress={onWrite} />
    </View>
  );
}

type ListData = InfiniteData<PaginatedApiResponse<ReviewResponse>, number>;

/** "Học viên đánh giá": the average with its distribution, then the newest reviews, ten at a time (cinx-web CourseReviewsSection); an enrolled learner writes or edits their own review in a sheet. */
export function Reviews({ courseId }: { courseId: string }) {
  const { t } = useTranslation(["course", "common", "mEngage"]);
  const queryClient = useQueryClient();
  const userId = useAuthStore(selectUserId);
  const enrolled = useEnrolledIds();
  const course = useQuery<CourseResponse | null>({ queryKey: courseKeys.detail(courseId), enabled: false });
  const [sheet, setSheet] = useState({ open: false, n: 0 });
  const stats = useQuery({
    queryKey: reviewKeys.stats(courseId),
    queryFn: async ({ signal }) => (await SocialStatisticsApi.getReviewStatistics(courseId, { signal })).data ?? null,
  });
  const list = useInfiniteQuery({
    queryKey: reviewKeys.list(courseId),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => ReviewApi.getReviewsByCourseId({ courseId, page: pageParam, size: PAGE, sort: '{"createdAt":"DESC"}' }, { signal }),
    getNextPageParam: (last, _all, page) => (page < (last.meta?.totalPages ?? 1) ? page + 1 : undefined),
  });
  const all = list.data?.pages.flatMap((p) => p.data ?? []) ?? [];
  const canWrite = Boolean(userId && enrolled.data?.has(courseId) && course.data?.instructor?.id !== userId);
  const mine = canWrite ? all.find((r) => r.userId === userId) : undefined;
  const reviews = mine ? all.filter((r) => r.id !== mine.id) : all;
  const count = stats.data?.reviewCount ?? 0;
  const average = stats.data?.averageRating ?? 0;
  const dist = stats.data?.ratingDistribution ?? {};

  const listKey = reviewKeys.list(courseId);
  const save = useMutation({
    mutationFn: async (value: ReviewValue) => {
      if (mine?.id) await ReviewApi.updateReview(mine.id, value);
      else await ReviewApi.createReview({ courseId, ...value });
    },
    onMutate: async (value) => {
      await queryClient.cancelQueries({ queryKey: reviewKeys.all(courseId) });
      const before = queryClient.getQueryData<ListData>(listKey);
      if (before) {
        const draft: ReviewResponse = { ...(mine ?? { id: "pending", userId: userId ?? undefined, createdAt: new Date().toISOString() }), ...value };
        const pages = before.pages.map((page, i) => ({
          ...page,
          data: mine ? (page.data ?? []).map((r) => (r.id === mine.id ? draft : r)) : i === 0 ? [draft, ...(page.data ?? [])] : page.data,
        }));
        queryClient.setQueryData<ListData>(listKey, { ...before, pages });
      }
      return { before };
    },
    onSuccess: () => {
      haptic.success();
      notify(t("course:composer.thanks"));
    },
    onError: (error, _value, ctx) => {
      if (ctx?.before) queryClient.setQueryData(listKey, ctx.before);
      haptic.error();
      notify(toApiError(error)?.status === 409 ? t("mEngage:review.exists") : t("course:composer.failed"));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all(courseId) });
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseId) });
    },
  });
  const openSheet = () => setSheet((s) => ({ open: true, n: s.n + 1 }));

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-baseline gap-x-2.5">
        <RNText className="font-sans-extrabold text-xl tracking-[-0.3px] text-fg">{t("course:reviews.title")}</RNText>
        {count ? <RNText className="font-sans-semibold text-sm text-fg-subtle">{t("course:reviews.count", { c: formatNumber(count) })}</RNText> : null}
      </View>

      <View className="rounded-xl bg-surface p-5">
        {stats.isPending ? (
          <View className="gap-2">
            <Skeleton className="h-11 w-28" />
            <Skeleton className="h-4 w-32" />
          </View>
        ) : (
          <>
            <View className="flex-row items-baseline gap-2">
              <RNText className="font-sans-extrabold text-[44px] leading-[48px] tracking-[-1px] text-fg">{count ? average.toFixed(1) : "–"}</RNText>
              <RNText className="font-sans-semibold text-[13px] text-fg-subtle">{t("course:reviews.outOf")}</RNText>
            </View>
            <View className="mb-3.5 mt-1.5">
              <Stars value={Math.round(average)} size={18} />
            </View>
            {[5, 4, 3, 2, 1].map((star) => {
              const pct = count ? Math.round(((dist[String(star)] ?? 0) / count) * 100) : 0;
              return (
                <View key={star} className="mt-[7px] flex-row items-center gap-2">
                  <RNText className="w-4 font-sans-bold text-xs text-fg-muted">{star}</RNText>
                  <View className="h-2 flex-1 overflow-hidden rounded-lg bg-soft">
                    <View className="h-full rounded-lg bg-star" style={{ width: `${pct}%` }} />
                  </View>
                  <RNText className="w-[34px] text-right font-sans-bold text-xs text-fg-subtle">{pct}%</RNText>
                </View>
              );
            })}
          </>
        )}
      </View>

      {canWrite && !list.isPending ? (mine ? <ReviewItem review={mine} own onEdit={mine.id === "pending" ? undefined : openSheet} /> : <WriteCard onWrite={() => openSheet()} />) : null}

      {list.isPending ? (
        <View className="gap-3">
          {[0, 1].map((i) => (
            <View key={i} className="gap-2.5 rounded-xl bg-surface px-4 py-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3.5 w-full" />
            </View>
          ))}
        </View>
      ) : list.isError ? (
        <EmptyState lucide={RefreshCw} title={t("course:section.failed")} action={<Button variant="primary" label={t("common:state.retry")} onPress={() => void list.refetch()} className="mt-2" />} />
      ) : reviews.length === 0 && !mine ? (
        <EmptyState lucide={MessageSquareText} title={t("course:reviews.empty")} body={t("course:reviews.emptyText")} />
      ) : (
        <View className="gap-3">
          {reviews.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </View>
      )}
      {canWrite ? (
        <ReviewSheet
          key={`${mine?.id ?? "new"}-${sheet.n}`}
          open={sheet.open}
          initial={mine ? { rating: mine.rating ?? 0, content: mine.content ?? "" } : undefined}
          onClose={() => setSheet((s) => ({ ...s, open: false }))}
          onSubmit={(value) => {
            setSheet((s) => ({ ...s, open: false }));
            save.mutate(value);
          }}
        />
      ) : null}
      {list.hasNextPage ? <Button variant="secondary" label={t("course:reviews.more")} loading={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} /> : null}
    </View>
  );
}
