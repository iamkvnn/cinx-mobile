import { useRouter } from "expo-router";
import { ArrowRight, Award, Heart, Play, Route, ShieldCheck, ShoppingCart, Sparkles } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, Text as RNText, View } from "react-native";
import { formatVnd } from "@/features/cart/format";
import { useCoursePlanAccess } from "@/features/plans";
import type { CourseResponse } from "@/shared/types";
import type { FeaturedPath } from "@/shared/types/featured";
import { Button, colors, Glass } from "@/shared/ui";
import { pricesOf } from "./catalog-model";
import { durationLabel } from "./course-model";
import { Dashed, InkCard } from "./ink";
import { type PurchaseMode } from "./PurchaseBar";

export interface BuyState {
  course: CourseResponse;
  mode: PurchaseMode;
  plan: ReturnType<typeof useCoursePlanAccess>;
  progress: { done: number; total: number } | null;
  wishlisted: boolean;
  busy: boolean;
  onLearn: () => void;
  onAdd: () => void;
  onBuyNow: () => void;
  onViewCart: () => void;
  onToggleWishlist: () => void;
}

const TEAR = 150;

/** The price with its strike and discount on ink. */
function PriceTag({ course }: { course: CourseResponse }) {
  const { effective, was, off } = pricesOf(course);
  return (
    <View className="flex-row flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <RNText className="font-sans-extrabold text-4xl leading-[40px] tracking-[-0.5px] text-white">{formatVnd(effective)}</RNText>
      {was ? <RNText className="font-sans-medium text-base text-white/50 line-through">{formatVnd(was)}</RNText> : null}
      {off > 0 ? (
        <View className="rounded-sm bg-pop px-1.5 py-0.5">
          <RNText className="font-sans-extrabold text-xs text-on-pop">−{off}%</RNText>
        </View>
      ) : null}
    </View>
  );
}

/** What the ticket says above its action, in place of the price when there is nothing to pay. */
function StateLine({ s }: { s: BuyState }) {
  const { t } = useTranslation("course");
  const percent = s.progress && s.progress.total ? Math.round((s.progress.done / s.progress.total) * 100) : 0;
  if (s.mode === "owned")
    return (
      <RNText className="font-sans-extrabold text-2xl text-white">
        {t("bar.owned")} · {percent}%
      </RNText>
    );
  if (s.plan?.held)
    return (
      <View className="flex-row items-center gap-1.5">
        <Sparkles size={20} color={colors.ok} />
        <RNText className="font-sans-extrabold text-2xl text-ok">{t("card.inPlan")}</RNText>
      </View>
    );
  return <PriceTag course={s.course} />;
}

/** The one next step for the state: continue, learn with the plan, view the cart, or add to the cart. */
function PrimaryAction({ s }: { s: BuyState }) {
  const { t } = useTranslation("course");
  if (s.mode === "owned") return <Button variant="tactile" size="lg" icon={Play} label={t("bar.continue")} onPress={s.onLearn} className="flex-1" />;
  if (s.plan?.held) return <Button variant="tactile" size="lg" icon={Play} label={t("card.learnNow")} onPress={s.onLearn} className="flex-1" />;
  if (s.mode === "incart") return <Button variant="tactile" size="lg" icon={ShoppingCart} label={t("bar.viewCart")} onPress={s.onViewCart} className="flex-1" />;
  return <Button variant="tactile" size="lg" icon={ShoppingCart} label={t("bar.add")} disabled={s.busy} onPress={s.onAdd} className="flex-1" />;
}

/** The ticket on ink: a rim, the price over a tear line, ticket fields under it, then the action. */
export function Ticket({ s, path, minutes, lessonCount }: { s: BuyState; path: FeaturedPath | null; minutes: number; lessonCount: number }) {
  const { t } = useTranslation("course");
  const router = useRouter();
  const step = path ? path.courses.findIndex((c) => c.id === s.course.id) + 1 : 0;
  const fields = [
    { label: t("v4.fieldLength"), value: durationLabel(t, minutes) || "—" },
    { label: t("v4.fieldLessons"), value: String(lessonCount) },
    { label: t("v4.fieldAccess"), value: t("v4.fieldLifetime") },
  ];
  const canWish = s.mode === "buy" && !s.plan?.held;
  const heart = canWish ? (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: s.wishlisted }}
      accessibilityLabel={s.wishlisted ? t("bar.unwishlist") : t("bar.wishlist")}
      onPress={s.onToggleWishlist}
      className={`size-12 items-center justify-center rounded-full ${Platform.OS === "ios" ? "" : "border border-white/20 active:bg-white/10"}`}
    >
      <Heart size={20} color={s.wishlisted ? colors.bad : "rgba(255,255,255,0.8)"} fill={s.wishlisted ? colors.bad : "none"} />
    </Pressable>
  ) : null;
  return (
    <View>
      <InkCard className="rounded-xl">
        <View className="justify-center gap-2.5 px-5" style={{ height: TEAR }}>
          <View className="flex-row items-center gap-1.5">
            {path && step > 0 ? <Route size={14} color={colors.pop} /> : null}
            <RNText className="font-sans-extrabold text-xs uppercase tracking-[0.6px] text-pop">
              {path && step > 0 ? t("v4.ticketStop", { n: step, N: path.courses.length, name: path.name }) : t("v4.ticketCourse")}
            </RNText>
          </View>
          <StateLine s={s} />
          {s.plan && !s.plan.held && s.mode === "buy" ? (
            <Pressable accessibilityRole="link" onPress={() => router.push("/plans")} className="min-h-6 flex-row items-center gap-1 self-start">
              <Sparkles size={16} color={colors.pop} />
              <RNText className="font-sans-bold text-sm text-pop">{t("card.planUpsell", { plan: s.plan.planName })}</RNText>
            </Pressable>
          ) : null}
        </View>
        <Dashed className="mx-5" />
        <View className="flex-row gap-3 px-5 pt-5">
          {fields.map((f) => (
            <View key={f.label} className="flex-1">
              <RNText className="font-sans-bold text-xs uppercase tracking-[0.5px] text-white/55">{f.label}</RNText>
              <RNText className="mt-1 font-sans-extrabold text-base text-white">{f.value}</RNText>
            </View>
          ))}
        </View>
        <View className="gap-3 px-5 pb-6 pt-5">
          <View className="flex-row items-center gap-2.5">
            <PrimaryAction s={s} />
            {heart && Platform.OS === "ios" ? (
              <Glass interactive tint="rgba(255,255,255,0.12)" style={{ borderRadius: 24, overflow: "hidden" }}>
                {heart}
              </Glass>
            ) : (
              heart
            )}
          </View>
          {s.mode === "buy" && !s.plan?.held ? (
            <Pressable accessibilityRole="button" disabled={s.busy} onPress={s.onBuyNow} className="min-h-6 flex-row items-center justify-center gap-1">
              <RNText className="font-sans-bold text-sm text-white/80">{t("bar.buyNow")}</RNText>
              <ArrowRight size={14} color="rgba(255,255,255,0.8)" />
            </Pressable>
          ) : null}
          <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
            {s.course.hasCertificate ? (
              <View className="flex-row items-center gap-1">
                <Award size={14} color="rgba(255,255,255,0.65)" />
                <RNText className="font-sans text-xs text-white/65">{t("meta.cert")}</RNText>
              </View>
            ) : null}
            <View className="flex-row items-center gap-1">
              <ShieldCheck size={14} color="rgba(255,255,255,0.65)" />
              <RNText className="font-sans text-xs text-white/65">{t("v4.secure")}</RNText>
            </View>
          </View>
        </View>
      </InkCard>
      {/* the tear: two notches on the ticket's edges where the dashed line meets them, in the canvas colour */}
      <View pointerEvents="none" className="absolute -left-3 size-6 rounded-full" style={{ top: TEAR - 12, backgroundColor: colors.canvas }} />
      <View pointerEvents="none" className="absolute -right-3 size-6 rounded-full" style={{ top: TEAR - 12, backgroundColor: colors.canvas }} />
    </View>
  );
}
