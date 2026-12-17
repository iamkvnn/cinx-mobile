import type { TFunction } from "i18next";
import { ArrowDown, ArrowRight, ArrowUp, Check, GraduationCap, RotateCcw, X } from "lucide-react-native";
import { Trans, useTranslation } from "react-i18next";
import { useEffect } from "react";
import { KeyboardAvoidingView, ScrollView, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn, SlideInRight, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import type { ReviewAnswer, ReviewItem } from "@/shared/types/review";
import { Button, colors, Hairline, haptic, RollingNumber, Screen, Text } from "@/shared/ui";
import { AnimatedView } from "@/shared/ui/styled";
import { ReviewQuestion, WhyNote } from "./ReviewQuestion";
import { MorphButton } from "./MorphButton";
import { INTERVALS, daysUntil } from "./review-data";
import { useReviewSession, type ReviewOutcome, type ReviewSession as Session } from "./use-review-session";
import { localeOf } from "@/shared/i18n";

/** One visit of today's queue as a deck: a card at a time, the cards still to come as edges behind it. */
export function ReviewSession({ items, dueTotal, onExit }: { items: ReviewItem[]; dueTotal: number; onExit: () => void }) {
  const session = useReviewSession(items);
  if (session.done) return <Summary outcomes={session.outcomes} dueTotal={dueTotal} onExit={onExit} />;
  return <Deck session={session} items={items} />;
}

function Deck({ session, items }: { session: Session; items: ReviewItem[] }) {
  const { t } = useTranslation("review");
  const { item, answer, setAnswer, result, check, index, outcomes } = session;
  const left = items.length - index - 1;
  const last = index + 1 >= items.length;
  const insets = useSafeAreaInsets();
  // the verdict is felt as well as read
  useEffect(() => {
    if (result) (result.correct ? haptic.success : haptic.error)();
  }, [result]);
  return (
    <Screen scroll={false} title={t("title")} subtitle={t("progress", { n: index + 1, total: items.length })}>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-4 pb-6 pt-4">
          <View accessibilityLabel={t("progressLabel")} className="flex-row gap-1">
            {items.map((it, k) => {
              const done = outcomes[k]?.answer;
              return <View key={it.reviewItemId} className={`h-1.5 flex-1 rounded-full ${done ? (done.correct ? "bg-ok" : "bg-bad") : k === index ? "bg-brand" : "bg-line"}`} />;
            })}
          </View>

          <View>
            {left > 1 ? <View className="absolute inset-x-5 -bottom-3 top-3 rounded-xl border border-line bg-surface opacity-60" /> : null}
            {left > 0 ? <View className="absolute inset-x-2.5 -bottom-1.5 top-1.5 rounded-xl border border-line bg-surface" /> : null}
            <AnimatedView key={item.reviewItemId} entering={SlideInRight.duration(220)}>
              <SwipeCard enabled={Boolean(result)} onSwiped={session.next}>
                <View className="gap-5 rounded-xl bg-surface p-5">
                  <View className="flex-row items-center gap-3">
                    <Text numberOfLines={1} className="font-sans flex-1 text-sm text-fg-muted">
                      <Text className="font-sans-semibold text-sm">{item.courseTitle}</Text>
                      {item.lessonTitle ? ` · ${item.lessonTitle}` : ""}
                    </Text>
                    <BoxPips box={result && !result.graduated ? result.box : item.box} label={result?.graduated ? t("v2.graduated") : t("v2.box", { n: result ? result.box : item.box })} />
                  </View>
                  <Text className="font-sans-bold text-xl leading-snug">{item.questionText}</Text>
                  <ReviewQuestion item={item} value={answer} onChange={setAnswer} result={result} />
                  {result ? <WhyNote text={result.explanation} /> : null}
                </View>
              </SwipeCard>
            </AnimatedView>
          </View>
          {left > 0 ? (
            <View className="items-center">
              <RollingNumber value={left} format={(n) => t("v2.left", { count: n })} className="font-sans text-sm text-fg-subtle" />
            </View>
          ) : null}
        </ScrollView>

        {/* the bar takes the verdict's tone, and before it the check spans the thumb's reach; MorphButton lays out in style, so one button lasts the whole question */}
        <View
          className={`flex-row items-center gap-3 border-t px-4 pt-3 ${result ? (result.correct ? "border-ok bg-ok-subtle" : "border-bad bg-bad-subtle") : "border-line bg-surface"}`}
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          {result || check.isError ? (
            <View className="min-w-0 flex-1">
              {result ? (
                <Verdict answer={result} from={item.box} />
              ) : (
                <Text accessibilityRole="alert" className="font-sans-semibold text-sm text-bad-strong">
                  {t("failed")}
                </Text>
              )}
            </View>
          ) : null}
          <MorphButton
            label={result ? (last ? t("finish") : t("nextQuestion")) : check.isError ? t("tryAgain") : t("check")}
            state={result ? (result.correct ? "correct" : "wrong") : "idle"}
            icon={!result && check.isError ? RotateCcw : undefined}
            iconRight={result ? ArrowRight : undefined}
            onPress={result ? session.next : session.submit}
            disabled={!result && !session.answered}
            loading={check.isPending}
            grow={!result && !check.isError}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** Pans the card sideways; letting go past a threshold (or flicking) throws it off and moves on. */
function SwipeCard({ enabled, onSwiped, children }: { enabled: boolean; onSwiped: () => void; children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const pan = usePanGesture({
    enabled,
    activeOffsetX: [-14, 14],
    failOffsetY: [-18, 18],
    onUpdate: (e) => {
      "worklet";
      x.value = e.translationX;
    },
    onDeactivate: (e) => {
      "worklet";
      if (Math.abs(e.translationX) > 110 || Math.abs(e.velocityX) > 900) {
        const direction = e.translationX >= 0 ? 1 : -1;
        x.value = withTiming(direction * width, { duration: 180 }, (finished) => {
          if (finished) scheduleOnRN(onSwiped);
        });
      } else {
        x.value = withSpring(0);
      }
    },
  });
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.abs(x.value) / width, 1) * 0.5,
    transform: [{ translateX: x.value }, { rotate: `${(x.value / width) * 10}deg` }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <AnimatedView style={style}>{children}</AnimatedView>
    </GestureDetector>
  );
}

/** Five pips, filled up to the box. */
function BoxPips({ box, label }: { box: number; label: string }) {
  return (
    <View accessibilityLabel={label} className="flex-row items-center gap-1.5">
      <View className="flex-row items-center gap-0.5">
        {INTERVALS.map((_, k) => (
          <View key={k} className={`h-2 w-1.5 rounded-xs ${k < box ? "bg-brand" : "bg-line"}`} />
        ))}
      </View>
      <Text className="font-sans-semibold text-xs text-fg-muted">{label}</Text>
    </View>
  );
}

function whenLabel(answer: ReviewAnswer, t: TFunction) {
  if (answer.graduated || !answer.nextDueOn) return t("v2.when.never");
  const days = daysUntil(answer.nextDueOn);
  return days <= 1 ? t("v2.when.tomorrow") : t("v2.when.days", { count: days });
}

/** Where a checked question went: verdict, move and when it comes back. */
function Verdict({ answer, from }: { answer: ReviewAnswer; from: number }) {
  const { t } = useTranslation("review");
  const tone = answer.correct ? "text-ok-strong" : "text-bad-strong";
  const color = answer.correct ? colors.okStrong : colors.bad;
  const Mark = answer.graduated ? GraduationCap : answer.correct ? Check : X;
  const Move = answer.correct ? ArrowUp : ArrowDown;
  const move = answer.graduated ? t("v2.move.graduate") : answer.correct ? t("v2.move.up", { to: answer.box }) : t("v2.move.reset");
  return (
    <View accessibilityRole="alert" className="gap-0.5">
      <View className="flex-row items-center gap-1.5">
        <Mark size={16} color={color} />
        <Text className={`font-sans-bold text-sm ${tone}`}>{answer.graduated ? t("v2.verdict.graduated") : answer.correct ? t("v2.verdict.right") : t("v2.verdict.wrong")}</Text>
      </View>
      <View className="flex-row items-center gap-1">
        {answer.box !== from || answer.graduated ? <Move size={12} color={color} /> : null}
        <Text numberOfLines={1} className="font-sans shrink text-xs text-fg-muted">
          {move} · {whenLabel(answer, t)}
        </Text>
      </View>
    </View>
  );
}

/** The end of a visit: the score, this visit's cards dropped into the five boxes, then when they come back. */
function Summary({ outcomes, dueTotal, onExit }: { outcomes: ReviewOutcome[]; dueTotal: number; onExit: () => void }) {
  const { t, i18n } = useTranslation("review");
  const right = outcomes.filter((o) => o.answer.correct).length;
  const left = Math.max(0, dueTotal - outcomes.length);
  const graduated = outcomes.filter((o) => o.answer.graduated);
  const days = new Map<string, number>();
  for (const o of outcomes) if (o.answer.nextDueOn && !o.answer.graduated) days.set(o.answer.nextDueOn, (days.get(o.answer.nextDueOn) ?? 0) + 1);
  const upcoming = [...days.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <Screen title={t("title")}>
      <AnimatedView entering={FadeIn.duration(300)} className="gap-6 rounded-xl bg-surface p-5">
        <View className="items-center gap-1">
          <Text className="font-sans-bold text-lg text-fg-muted">{t("v2.summary.title")}</Text>
          <Text className="font-sans-bold text-3xl">
            <Trans t={t} i18nKey="v2.summary.score" values={{ right, total: outcomes.length }} components={{ b: <Text className="font-sans-extrabold text-4xl text-brand" /> }} />
          </Text>
          {left > 0 ? <Text className="font-sans text-center text-sm text-fg-muted">{t("v2.summary.left", { count: left })}</Text> : null}
        </View>

        <View className="gap-3">
          <Text className="font-sans-semibold text-sm">{t("v2.summary.boxes")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {INTERVALS.map((interval, k) => (
              <BoxCell key={k} title={t("v2.box", { n: k + 1 })} detail={t("v2.interval", { count: interval })} outcomes={outcomes.filter((o) => !o.answer.graduated && o.answer.box === k + 1)} />
            ))}
            <BoxCell title={t("v2.graduated")} outcomes={graduated} tone="ok" />
          </View>
        </View>

        <View className="gap-3">
          <Text className="font-sans-semibold text-sm">{t("v2.summary.next")}</Text>
          {upcoming.length ? (
            <View className="overflow-hidden rounded-lg bg-canvas">
              {upcoming.map(([day, count], i) => (
                <View key={day}>
                  {i > 0 ? <Hairline inset={10.5} end={10.5} /> : null}
                  <View className="flex-row items-baseline justify-between px-3 py-2.5">
                    <Text className="font-sans-semibold text-sm">{dayName(day, i18n.language, t("v2.summary.tomorrow"))}</Text>
                    <Text className="font-sans text-sm text-fg-muted">{t("v2.summary.count", { count })}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text className="font-sans text-sm text-fg-muted">{t("v2.summary.none")}</Text>
          )}
        </View>

        <View className="items-center">
          <Button variant="tactile" size="lg" label={t("v2.summary.back")} iconRight={ArrowRight} onPress={onExit} />
        </View>
      </AnimatedView>
    </Screen>
  );
}

function BoxCell({ title, detail, outcomes, tone }: { title: string; detail?: string; outcomes: ReviewOutcome[]; tone?: "ok" }) {
  return (
    <View className={`w-[31%] grow gap-2 rounded-md p-2.5 ${tone === "ok" ? "bg-ok-subtle" : "bg-soft"}`}>
      <View>
        <Text className={`font-sans-semibold text-sm ${tone === "ok" ? "text-ok-strong" : ""}`}>{title}</Text>
        {detail ? <Text className="font-sans text-xs text-fg-muted">{detail}</Text> : null}
      </View>
      <View className="min-h-8 flex-row flex-wrap gap-1">
        {outcomes.map((o) => (
          <View key={o.item.reviewItemId} accessibilityLabel={o.item.questionText} className={`h-6 w-4 rounded-xs ${o.answer.correct ? "bg-ok" : "bg-bad"}`} />
        ))}
      </View>
    </View>
  );
}

/** "Ngày mai", else the weekday and date ("Th 7 · 7/11"). */
function dayName(iso: string, language: string, tomorrow: string) {
  if (daysUntil(iso) <= 1) return tomorrow;
  const d = new Date(`${iso}T00:00:00`);
  const weekday = d.toLocaleDateString(localeOf(language), { weekday: "short" });
  return `${weekday} · ${d.getDate()}/${d.getMonth() + 1}`;
}
