import { StatusBar } from "expo-status-bar";
import { Check, Copy, Flame, Sparkles, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Image as RNImage, Modal, PanResponder, Pressable, Text as RNText, useWindowDimensions, View } from "react-native";
import { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Wash } from "@/features/home/components/Wash";
import { copyText, shareText } from "@/shared/lib/copy";
import type { MyCourse } from "@/shared/types/my-learning";
import { Button, colors, haptic, RollingNumber, Text } from "@/shared/ui";
import { AnimatedView } from "@/shared/ui/styled";
import { percentOf } from "../data";

export type RecapData = {
  /** Mon to Sun of this week */
  days: { date: string; seconds: number }[];
  /** lessons finished this week, from the plan; null with no plan */
  lessons: number | null;
  streak: number | null;
  /** the course studied most recently */
  course?: MyCourse;
};

const SLIDE_MS = 5000;
const TICK_MS = 50;
const ACCENTS = [colors.brand, colors.ok, colors.warn, colors.brandDepth, colors.pop];

/** The "Tuần qua" entry: a ring-avatar row that opens the stories. */
export function WeekRecapChip({ data }: { data: RecapData }) {
  const { t } = useTranslation("myLearning");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} className="flex-row items-center gap-3 rounded-xl bg-surface p-3 active:bg-soft">
        <View className="size-14 items-center justify-center rounded-full border-2 border-brand">
          <View className="size-11 items-center justify-center rounded-full bg-brand-subtle">
            <Sparkles size={22} color={colors.brand} />
          </View>
        </View>
        <View className="min-w-0 flex-1">
          <Text className="font-sans-extrabold text-base">{t("recap.title")}</Text>
          <Text numberOfLines={1} className="font-sans-medium text-sm text-fg-muted">
            {t("recap.text")}
          </Text>
        </View>
      </Pressable>
      {open ? <WeekRecapStories data={data} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** A value that starts at zero and rolls up when its slide appears. */
function Counted({ value, format, className }: { value: number; format: (n: number) => string; className: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setShown(value), 150);
    return () => clearTimeout(id);
  }, [value]);
  return <RollingNumber value={shown} format={format} className={className} style={{ lineHeight: 56 }} />;
}

function WeekRecapStories({ data, onClose }: { data: RecapData; onClose: () => void }) {
  const { t } = useTranslation("myLearning");
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const labels = t("week.days", { returnObjects: true }) as string[];
  const minutes = Math.round(data.days.reduce((sum, d) => sum + d.seconds, 0) / 60);
  const peak = Math.max(1, ...data.days.map((d) => d.seconds));

  const slides = useMemo(() => {
    const list: ("minutes" | "lessons" | "streak" | "course" | "end")[] = ["minutes"];
    if (data.lessons != null) list.push("lessons");
    if (data.streak != null) list.push("streak");
    if (data.course) list.push("course");
    list.push("end");
    return list;
  }, [data.lessons, data.streak, data.course]);

  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const last = index === slides.length - 1;

  const go = useCallback((to: number) => {
    setIndex(Math.max(0, Math.min(slides.length - 1, to)));
    setProgress(0);
  }, [slides.length]);

  // time moves the slides on, except while held and on the last one
  useEffect(() => {
    if (held || last) return;
    const id = setInterval(() => {
      setProgress((p) => {
        if (p + TICK_MS / SLIDE_MS < 1) return p + TICK_MS / SLIDE_MS;
        go(index + 1);
        return 0;
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [held, last, index, go]);

  // a pull down closes, as in Instagram; taps still reach the pressables underneath
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 16 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
        onPanResponderGrant: () => setHeld(true),
        onPanResponderRelease: (_, g) => {
          setHeld(false);
          if (g.dy > height * 0.12) onClose();
        },
        onPanResponderTerminate: () => setHeld(false),
      }),
    [height, onClose],
  );

  const [copied, setCopied] = useState(false);
  const recapText = () => t("recap.shareText", { minutes, lessons: data.lessons ?? 0, streak: data.streak ?? 0 });

  const slide = slides[index];
  const accent = ACCENTS[Math.min(index, ACCENTS.length - 1)];
  const big = "font-sans-extrabold text-5xl text-white";

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar style="light" />
      <View className="flex-1 bg-ink" {...pan.panHandlers}>
        <Wash id={`recap-${index}`} stops={[[0, accent, 0.85], [0.7, colors.ink, 1], [1, colors.ink, 1]]} />
        <View className="flex-1 gap-5 px-5" style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }}>
          <View className="flex-row items-center gap-3">
            <View accessibilityLabel={t("recap.progress", { n: index + 1, total: slides.length })} className="flex-1 flex-row gap-1">
              {slides.map((key, i) => (
                <View key={key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                  <View className="h-full rounded-full bg-white" style={{ width: `${i < index ? 100 : i === index ? progress * 100 : 0}%` }} />
                </View>
              ))}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t("recap.close")} onPress={onClose} hitSlop={8} className="size-9 items-center justify-center rounded-full active:bg-white/15">
              <X size={22} color={colors.white} />
            </Pressable>
          </View>

          <AnimatedView key={slide} entering={FadeInDown.duration(320)} className="flex-1 justify-center gap-4">
            {slide === "minutes" ? (
              <>
                <Text className="font-sans-semibold text-lg text-white/80">{t("recap.minutes.lead")}</Text>
                <Counted value={minutes} format={(n) => t("recap.minutes.value", { n })} className={big} />
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="mt-2 h-28 flex-row items-end gap-2">
                  {data.days.map((d, i) => (
                    <View key={d.date} className="h-full flex-1 items-center gap-1.5">
                      <View className="w-full flex-1 justify-end">
                        <View className={`w-full rounded-sm ${d.seconds > 0 ? "bg-pop" : "bg-white/20"}`} style={{ height: `${Math.max(6, (d.seconds / peak) * 100)}%` }} />
                      </View>
                      <Text className="font-sans-bold text-xs text-white/70">{labels[i]}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
            {slide === "lessons" ? (
              <>
                <Text className="font-sans-semibold text-lg text-white/80">{t("recap.lessons.lead")}</Text>
                <Counted value={data.lessons ?? 0} format={(n) => t("recap.lessons.value", { count: n })} className={big} />
                <Text className="font-sans-medium text-base text-white/80">{data.lessons ? t("recap.lessons.some") : t("recap.lessons.none")}</Text>
              </>
            ) : null}
            {slide === "streak" ? (
              <>
                <Flame size={56} color={colors.pop} />
                <Text className="font-sans-semibold text-lg text-white/80">{t("recap.streak.lead")}</Text>
                <Counted value={data.streak ?? 0} format={(n) => t("recap.streak.value", { n })} className={big} />
                <Text className="font-sans-medium text-base text-white/80">{data.streak ? t("recap.streak.some") : t("recap.streak.none")}</Text>
              </>
            ) : null}
            {slide === "course" && data.course ? (
              <>
                <Text className="font-sans-semibold text-lg text-white/80">{t("recap.course.lead")}</Text>
                {data.course.thumbnailUrl ? <RNImage source={{ uri: data.course.thumbnailUrl }} resizeMode="cover" className="aspect-video w-full rounded-lg" /> : null}
                <RNText className="font-sans-extrabold text-3xl leading-9 text-white">{data.course.title}</RNText>
                <Text className="font-sans-medium text-base text-white/80">{t("recap.course.progress", { pct: percentOf(data.course) })}</Text>
              </>
            ) : null}
            {slide === "end" ? (
              <>
                <Sparkles size={48} color={colors.pop} />
                <RNText className="font-sans-extrabold text-4xl leading-10 text-white">{t("recap.end.title")}</RNText>
                <Text className="font-sans-medium text-base text-white/80">{t("recap.end.text")}</Text>
              </>
            ) : null}
          </AnimatedView>

          {last ? (
            <View className="flex-row gap-3">
              <Button variant="pop" size="lg" label={t("recap.share")} onPress={() => void shareText(recapText())} className="flex-1" />
              <Pressable accessibilityRole="button" accessibilityLabel={t("mEngage:copy.action")} onPress={() => {
                  void copyText(recapText(), t("recap.copied"));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }} className="size-14 items-center justify-center rounded-xl border border-white/30 active:bg-white/10">
                {copied ? <Check size={20} color={colors.pop} /> : <Copy size={20} color={colors.white} />}
              </Pressable>
              <Button variant="ghost" size="lg" label={t("recap.done")} onPress={onClose} className="flex-1" textClassName="text-white" />
            </View>
          ) : null}
        </View>

        {/* tap zones over the content, under the controls: left third back, the rest forward, hold to pause */}
        <View pointerEvents="box-none" className="absolute inset-x-0 flex-row" style={{ top: insets.top + 60, bottom: last ? insets.bottom + 90 : 0 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("recap.prev")}
            onPress={() => { haptic.select(); go(index - 1); }}
            onLongPress={() => setHeld(true)}
            delayLongPress={220}
            onPressOut={() => setHeld(false)}
            className="flex-1"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("recap.next")}
            onPress={() => { haptic.select(); if (!last) go(index + 1); }}
            onLongPress={() => setHeld(true)}
            delayLongPress={220}
            onPressOut={() => setHeld(false)}
            className="flex-[2]"
          />
        </View>
      </View>
    </Modal>
  );
}
