import { Check, ChevronDown, ChevronUp, Lock, Play, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { ProgressBar, Text, colors } from "@/shared/ui";
import type { PlayerOutline } from "./data";
import type { LessonKind } from "./model";
import { LESSON_KIND_ICON } from "@/shared/lesson-kinds";

export const KIND_ICON: Record<LessonKind, LucideIcon> = LESSON_KIND_ICON;

const RING = 36;
const STROKE = 3.5;

/** The chapter's progress ring: a soft track with the lime arc of finished lessons (the web's conic gradient). */
function Ring({ value, children }: { value: number; children: React.ReactNode }) {
  const r = (RING - STROKE) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View className="size-9 items-center justify-center">
      <Svg width={RING} height={RING} style={{ position: "absolute" }}>
        <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={colors.soft} strokeWidth={STROKE} fill="none" />
        {value > 0 ? (
          <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={colors.pop} strokeWidth={STROKE} fill="none" strokeDasharray={`${c * value} ${c}`} strokeLinecap="round" rotation={-90} origin={`${RING / 2}, ${RING / 2}`} />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

const hours = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}′` : ""}` : `${minutes}′`);

interface Props {
  outline: PlayerOutline;
  currentId: string;
  percent: number;
  onOpen: (lessonId: string) => void;
}

/** The course outline in the sheet (cinx-web PlayerJourney): progress on top, chapters as rings, the current one open. */
export function PlayerJourney({ outline, currentId, percent, onOpen }: Props) {
  const { t } = useTranslation("player");
  const byId = new Map(outline.lessons.map((l) => [l.id, l]));
  const currentChapter = byId.get(currentId)?.chapter ?? 1;
  // mounted by the sheet each time it opens, so the current chapter starts open
  const [open, setOpen] = useState<Set<number>>(new Set([currentChapter]));
  const total = outline.lessons.length;

  const lockReason = (missing: string[]) =>
    missing.length === 1 ? t("journey.lockLesson", { title: byId.get(missing[0])?.title ?? "" }) : t("journey.lockMany", { n: missing.length });

  return (
    <ScrollView contentContainerClassName="px-3.5 pb-4 pt-2">
      <View className="mb-4 gap-2.5 px-1">
        <ProgressBar value={percent / 100} className="h-1.5" />
        <Text className="self-end font-sans-bold text-sm text-fg-subtle">{outline.completed.size}/{total} · {percent}%</Text>
      </View>
      {outline.chapters.map((chapter, k) => {
        const number = k + 1;
        const done = chapter.lessons.filter((l) => outline.completed.has(l.id)).length;
        const allDone = chapter.lessons.length > 0 && done === chapter.lessons.length;
        const isCurrent = number === currentChapter;
        const allLocked = chapter.lessons.length > 0 && chapter.lessons.every((l) => outline.locks.has(l.id));
        const isOpen = open.has(number);
        const minutes = chapter.lessons.reduce((n, l) => n + (l.minutes ?? 0), 0);
        const Chevron = isOpen ? ChevronUp : ChevronDown;
        return (
          <View key={chapter.id} className="pb-3">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              onPress={() => setOpen((s) => { const n = new Set(s); if (n.has(number)) n.delete(number); else n.add(number); return n; })}
              className="flex-row items-start gap-2.5"
            >
              <Ring value={chapter.lessons.length ? done / chapter.lessons.length : 0}>
                <View className={`size-7 items-center justify-center rounded-full ${allDone ? "bg-pop" : isCurrent ? "bg-brand" : "bg-surface"}`}>
                  {allDone ? <Check size={14} color={colors.onPop} strokeWidth={3} /> : allLocked ? <Lock size={14} color={colors.fgMuted} /> : (
                    <Text className={`font-sans-extrabold text-xs ${isCurrent ? "text-on-brand" : "text-fg-muted"}`}>{number}</Text>
                  )}
                </View>
              </Ring>
              <View className="min-w-0 flex-1 pt-0.5">
                <Text className="font-sans-extrabold text-base leading-snug">{chapter.title}</Text>
                <Text className={`font-sans-semibold text-xs ${allLocked ? "text-warn-strong" : "text-fg-subtle"}`}>
                  {allLocked ? t("journey.chapterLocked") : minutes > 0 ? t("journey.chapterMeta", { d: done, n: chapter.lessons.length, time: hours(minutes) }) : t("journey.chapterMetaNoTime", { d: done, n: chapter.lessons.length })}
                </Text>
              </View>
              <View className="pt-1"><Chevron size={16} color={colors.fgSubtle} /></View>
            </Pressable>
            {isOpen ? (
              <View className="mt-2 gap-0.5 py-1">
                {chapter.lessons.map((lesson) => {
                  const isDone = outline.completed.has(lesson.id);
                  const missing = outline.locks.get(lesson.id);
                  const now = lesson.id === currentId;
                  const Icon = isDone ? Check : missing ? Lock : now ? Play : KIND_ICON[lesson.kind];
                  const item = outline.items.get(lesson.id);
                  const graded = lesson.kind !== "VIDEO" && lesson.kind !== "ARTICLE" && item?.isCompleted;
                  const passed = item?.isPassed === true;
                  return (
                    <Pressable
                      key={lesson.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: now }}
                      onPress={() => onOpen(lesson.id)}
                      className={`min-h-11 flex-row items-center gap-2.5 rounded-sm py-1.5 pl-3 pr-3 ${now ? "border-l-[3px] border-brand bg-brand-subtle" : "active:bg-soft"}`}
                    >
                      <View className={`size-7 items-center justify-center rounded-md ${isDone ? "bg-pop" : now ? "bg-brand" : "bg-soft"}`}>
                        <Icon size={14} color={isDone ? colors.onPop : now ? colors.white : colors.fgSubtle} strokeWidth={isDone ? 3 : 2} />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text numberOfLines={2} className={`font-sans text-base leading-snug ${now ? "font-sans-extrabold text-brand" : isDone ? "font-sans-semibold text-fg-muted" : "font-sans-semibold"}`}>{lesson.title}</Text>
                        {missing ? <Text className="mt-0.5 font-sans-semibold text-xs text-warn-strong">{lockReason(missing)}</Text> : null}
                      </View>
                      {graded && !now ? (
                        <View className={`h-5 justify-center rounded-full px-2 ${passed ? "bg-ok-subtle" : "bg-bad-subtle"}`}>
                          <Text className={`font-sans-extrabold text-xs ${passed ? "text-ok-strong" : "text-bad"}`}>
                            {passed ? t("journey.passed", { s: Math.round((item?.score ?? 0) * 10) / 10 }) : t("journey.failed")}
                          </Text>
                        </View>
                      ) : lesson.minutes ? (
                        <Text className={`font-sans text-xs ${now ? "font-sans-bold text-brand" : "font-sans-semibold text-fg-subtle"}`}>{t("journey.minutes", { m: lesson.minutes })}</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}
