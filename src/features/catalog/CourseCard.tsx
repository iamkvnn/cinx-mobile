import { useRouter } from "expo-router";
import { Award, Star } from "lucide-react-native";
import { useRef, type ComponentRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { formatNumber, formatVnd } from "@/features/cart/format";
import type { CourseResponse } from "@/shared/types";
import { Image } from "@/shared/ui/styled";
import { Badge, colors } from "@/shared/ui";
import { pricesOf } from "./catalog-model";
import { CourseImage } from "./CourseImage";
import { CoursePeek, usePeekTrigger } from "./CoursePeek";

// a course counts as new for 45 days after publishing, and as a bestseller from 10,000 learners (cinx-web CourseCard)
const NEW_DAYS = 45;
const BESTSELLER = 10_000;

/** The one badge a rich card shows under its discount: in a plan, bestseller or new, in that order. */
function badgeOf(course: CourseResponse): "inPlan" | "bestseller" | "new" | null {
  if (course.isInSubscription) return "inPlan";
  if ((course.enrollmentCount ?? 0) >= BESTSELLER) return "bestseller";
  const published = course.publishedAt ? Date.parse(course.publishedAt) : NaN;
  return Number.isFinite(published) && Date.now() - published < NEW_DAYS * 86_400_000 ? "new" : null;
}

const BADGE_BOX = { inPlan: "bg-ai", bestseller: "bg-star", new: "bg-surface" } as const;
const BADGE_TEXT = { inPlan: "text-white", bestseller: "text-ink", new: "text-brand" } as const;

/** The picture of a card with its discount chip and badge laid over it. `small` is the phone row's chip size. */
export function Thumb({ course, small = false, className = "", showCert = false }: { course: CourseResponse; small?: boolean; className?: string; showCert?: boolean }) {
  const { t } = useTranslation("common");
  const badge = badgeOf(course);
  const off = pricesOf(course).off;
  return (
    <View className={`relative ${className}`}>
      <CourseImage uri={course.images?.[0]?.imageUrl} className="size-full" rounded={small ? "rounded-xl" : "rounded-none"} />
      {badge ? (
        <View className={`absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 ${BADGE_BOX[badge]}`}>
          <RNText className={`font-sans-extrabold text-xs ${BADGE_TEXT[badge]}`}>{t(`card.${badge}`)}</RNText>
        </View>
      ) : null}
      {off > 0 ? (
        <View className={`absolute left-1.5 top-1.5 rounded-lg bg-pop ${small ? "h-5 px-1.5" : "h-6 px-2"} justify-center`}>
          <RNText className="font-sans-extrabold text-xs text-on-pop">−{off}%</RNText>
        </View>
      ) : null}
      {showCert && course.hasCertificate ? (
        <View className="absolute right-2 top-2 size-7 items-center justify-center rounded-lg bg-white/90">
          <Award size={16} color={colors.brand} />
        </View>
      ) : null}
    </View>
  );
}

/** Rating star and number: the one line of proof a rich card carries. */
export function RatingStar({ rating }: { rating?: number }) {
  if (!rating || rating <= 0) return null;
  return (
    <View className="shrink-0 flex-row items-center gap-0.5">
      <Star size={14} color={colors.star} fill={colors.star} />
      <RNText className="font-sans-bold text-sm text-fg">{rating.toFixed(1)}</RNText>
    </View>
  );
}

function PriceLine({ course, owned }: { course: CourseResponse; owned: boolean }) {
  const { t } = useTranslation("mShop");
  const { effective, was } = pricesOf(course);
  if (owned) return <Badge tone="ok" label={t("catalog.owned")} />;
  return (
    <View className="flex-row flex-wrap items-baseline gap-x-2">
      <RNText className="font-sans-extrabold text-[17px] text-fg">{formatVnd(effective)}</RNText>
      {was ? <RNText className="font-sans-semibold text-[13px] text-fg-subtle line-through">{formatVnd(was)}</RNText> : null}
    </View>
  );
}

/**
 * A course card as cinx-web draws it on a phone. `row` (the catalog's rich card): a small 4:3 picture at the left, title,
 * instructor with rating, price. `stacked` (rails, the instructor's page): the picture on top; `detail` adds the category,
 * certificate and meta line the instructor's page shows instead of the instructor.
 */
export function CourseCard({ course, owned = false, variant = "row", detail = false }: { course: CourseResponse; owned?: boolean; variant?: "row" | "stacked"; detail?: boolean }) {
  const { t } = useTranslation("common");
  const router = useRouter();
  const ref = useRef<ComponentRef<typeof Pressable>>(null);
  const peek = usePeekTrigger();
  const open = () => router.push({ pathname: "/courses/[id]", params: { id: course.id! } });
  const title = course.title ?? t("card.untitled");

  let className: string;
  let content: ReactNode;
  if (variant === "stacked") {
    const hours = course.duration ? Math.max(1, Math.round(course.duration / 60)) : 0;
    className = "overflow-hidden rounded-2xl bg-surface";
    content = (
      <>
        <Thumb course={course} className="aspect-video w-full" />
        <View className="gap-1.5 px-3.5 pb-3.5 pt-3">
          {detail ? (
            <View className="flex-row items-center gap-2">
              <RNText numberOfLines={1} className="min-w-0 shrink font-sans-semibold text-xs text-brand">
                {course.category?.name}
              </RNText>
              {course.hasCertificate ? (
                <View className="ml-auto rounded-full bg-brand-subtle px-2.5 py-0.5">
                  <RNText className="font-sans-semibold text-xs text-brand">{t("card.certificate")}</RNText>
                </View>
              ) : null}
            </View>
          ) : null}
          <RNText numberOfLines={2} className="font-sans-extrabold text-[15.5px] leading-[21px] text-fg">
            {title}
          </RNText>
          {detail ? (
            <View className="flex-row flex-wrap items-center gap-x-2.5 gap-y-1">
              {course.rating && course.rating > 0 ? (
                <View className="flex-row items-center gap-1">
                  <Star size={14} color={colors.star} fill={colors.star} />
                  <RNText className="font-sans-extrabold text-[12.5px] text-warn-strong">{course.rating.toFixed(1)}</RNText>
                  {course.ratingCount ? <RNText className="font-sans-semibold text-[12.5px] text-fg-subtle">({formatNumber(course.ratingCount)})</RNText> : null}
                </View>
              ) : null}
              {course.enrollmentCount ? <RNText className="font-sans-semibold text-[12.5px] text-fg-subtle">{t("card.learners", { n: formatNumber(course.enrollmentCount) })}</RNText> : null}
              {hours ? <RNText className="font-sans-semibold text-[12.5px] text-fg-subtle">{t("card.hours", { n: hours })}</RNText> : null}
            </View>
          ) : (
            <View className="flex-row items-center gap-1.5">
              <RNText numberOfLines={1} className="min-w-0 shrink font-sans text-sm text-fg-muted">
                {course.instructor?.name}
              </RNText>
              <RatingStar rating={course.rating} />
            </View>
          )}
          <View className="pt-1">
            <PriceLine course={course} owned={owned} />
          </View>
        </View>
      </>
    );
  } else {
    className = "flex-row gap-3 rounded-2xl bg-surface p-2.5";
    content = (
      <>
        <Thumb course={course} small className="aspect-[4/3] w-[136px] shrink-0 self-start" />
        <View className="min-w-0 flex-1 gap-1 py-0.5">
          <RNText numberOfLines={3} className="font-sans-extrabold text-[15.5px] leading-[21px] text-fg">
            {title}
          </RNText>
          <View className="flex-row items-center gap-1.5">
            <RNText numberOfLines={1} className="min-w-0 shrink font-sans text-sm text-fg-muted">
              {course.instructor?.name}
            </RNText>
            <RatingStar rating={course.rating} />
          </View>
          <View className="pt-1">
            <PriceLine course={course} owned={owned} />
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={title}
        disabled={!course.id}
        onPress={open}
        onLongPress={() => peek.start(ref.current)}
        delayLongPress={350}
        className={className}
      >
        {content}
      </Pressable>
      <CoursePeek rect={peek.rect} onClose={peek.close} course={course} owned={owned} className={className}>
        {content}
      </CoursePeek>
    </>
  );
}

/** A small circle picture, as the instructor line of the course hero. */
export function RoundImage({ uri, size = 40, ring = "border-white/20" }: { uri?: string | null; size?: number; ring?: string }) {
  if (!uri) return null;
  return <Image source={{ uri }} className={`rounded-full border-2 ${ring}`} style={{ width: size, height: size }} contentFit="cover" />;
}
