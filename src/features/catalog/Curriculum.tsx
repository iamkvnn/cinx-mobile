import { Check, ChevronDown, ChevronUp, Flag, Lock, Play, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { colors, Hairline } from "@/shared/ui";
import { durationLabel, type CourseChapter, type CourseLesson, type LessonKind } from "./course-model";
import { LESSON_KIND_ICON } from "@/shared/lesson-kinds";

const KIND_ICON: Record<LessonKind, LucideIcon> = LESSON_KIND_ICON;

const sumMinutes = (lessons: CourseLesson[]) => lessons.reduce((sum, l) => sum + (l.minutes ?? 0), 0);

/** One lesson of a chapter: its kind in a tile, title over kind and length, and the state at the right (lock, preview, start). */
function LessonRow({ lesson, owned, done, onOpen, onPreview }: { lesson: CourseLesson; owned: boolean; done: boolean; onOpen: (lessonId: string) => void; onPreview: (lesson: CourseLesson) => void }) {
  const { t } = useTranslation(["course", "mShop"]);
  const Icon = KIND_ICON[lesson.kind];
  const meta = [t(`course:journey.type.${lesson.kind}`), lesson.minutes ? t("course:journey.minutes", { m: lesson.minutes }) : null].filter(Boolean).join(" · ");
  const lab = lesson.kind === "LAB";
  const preview = lesson.preview && !owned;
  const box = owned ? (done ? "bg-ok-subtle" : "bg-brand-subtle") : preview ? "bg-pop-subtle" : "bg-soft";
  const iconColor = owned ? (done ? colors.okStrong : colors.brand) : preview ? colors.onPop : colors.fgSubtle;
  const body = (
    <>
      <View className={`size-8 items-center justify-center rounded-lg ${box}`}>{owned && done ? <Check size={17} color={iconColor} /> : <Icon size={17} color={iconColor} />}</View>
      <View className="min-w-0 flex-1">
        <RNText numberOfLines={2} className={`font-sans-semibold text-sm leading-[19px] ${owned || preview ? "text-fg" : "text-fg-muted"}`}>
          {lesson.title}
        </RNText>
        <RNText className="font-sans-medium text-xs text-fg-subtle">{meta}</RNText>
      </View>
      {lab ? (
        <View className="rounded-full bg-warn-subtle px-2.5 py-0.5">
          <RNText className="font-sans-bold text-xs text-warn-strong">{t("mShop:course.labOnWeb")}</RNText>
        </View>
      ) : owned ? (
        <View accessibilityLabel={done ? t("course:journey.rewatch") : t("course:journey.start")} className="size-7 items-center justify-center rounded-full bg-brand-subtle">
          <Play size={12} color={colors.brand} fill={colors.brand} />
        </View>
      ) : preview ? (
        <View className="h-6 flex-row items-center gap-1 rounded-full bg-pop px-2.5">
          <Play size={10} color={colors.onPop} fill={colors.onPop} />
          <RNText className="font-sans-extrabold text-[11px] text-on-pop">{t("course:journey.try")}</RNText>
        </View>
      ) : (
        <Lock size={16} color={colors.fgSubtle} />
      )}
    </>
  );
  const row = "min-h-14 flex-row items-center gap-3 px-4 py-2.5";
  const playable = preview && (lesson.kind === "VIDEO" || lesson.kind === "ARTICLE");
  if ((owned && !lab) || playable) {
    return (
      <Pressable accessibilityRole="button" onPress={() => (playable ? onPreview(lesson) : onOpen(lesson.id))} className={`${row} active:bg-soft`}>
        {body}
      </Pressable>
    );
  }
  return (
    <View accessibilityLabel={!owned && !preview ? t("course:journey.rowLocked", { title: lesson.title }) : undefined} className={row}>
      {body}
    </View>
  );
}

/**
 * The course's outline as inset grouped sections: each chapter's small-caps header (count and length) above a surface
 * whose first row folds it, then its lessons; the first chapter open, a goal row at the end.
 */
export function Curriculum({
  chapters,
  owned,
  completed,
  hasCertificate,
  certificateTitle,
  onOpenLesson,
  onPreviewLesson,
}: {
  chapters: CourseChapter[];
  owned: boolean;
  completed: Set<string>;
  hasCertificate: boolean;
  certificateTitle?: string;
  onOpenLesson: (lessonId: string) => void;
  onPreviewLesson: (lesson: CourseLesson) => void;
}) {
  const { t } = useTranslation("course");
  const [open, setOpen] = useState<Set<string>>(() => new Set(chapters[0] ? [chapters[0].id] : []));

  if (chapters.length === 0) return <RNText className="font-sans text-sm text-fg-muted">{t("journey.empty")}</RNText>;

  const lessons = chapters.flatMap((c) => c.lessons);
  const previews = lessons.filter((l) => l.preview).length;
  const allOpen = open.size === chapters.length;
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const total = sumMinutes(lessons);

  return (
    <View>
      <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2">
        <RNText className="shrink font-sans text-sm text-fg-muted">
          {t("journey.total", { c: chapters.length, l: lessons.length })}
          {total ? ` · ${durationLabel(t, total)}` : ""}
          {previews > 0 && !owned ? <RNText className="font-sans-bold text-on-pop"> · {t("journey.previews", { p: previews })}</RNText> : null}
        </RNText>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setOpen(allOpen ? new Set() : new Set(chapters.map((c) => c.id)))}>
          <RNText className="font-sans-bold text-sm text-brand">{allOpen ? t("v4.foldAll") : t("v4.openAll")}</RNText>
        </Pressable>
      </View>

      <View className="gap-5">
        {chapters.map((chapter, k) => {
          const expanded = open.has(chapter.id);
          const minutes = sumMinutes(chapter.lessons);
          const free = chapter.lessons.filter((l) => l.preview).length;
          const done = owned ? chapter.lessons.filter((l) => completed.has(l.id)).length : 0;
          const head = [t("v4.chapter", { n: k + 1 }), t("meta.lessons", { k: chapter.lessons.length }), durationLabel(t, minutes)].filter(Boolean).join(" · ");
          return (
            <View key={chapter.id}>
              <RNText className="mb-1.5 px-4 font-sans-semibold text-xs uppercase tracking-wider text-fg-subtle">{head}</RNText>
              <View className="overflow-hidden rounded-xl bg-surface">
                <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => toggle(chapter.id)} className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-soft">
                  <View className="min-w-0 flex-1 gap-1">
                    <RNText className="font-sans-extrabold text-base leading-[22px] text-fg">{chapter.title}</RNText>
                    {(free > 0 && !owned) || owned ? (
                      <View className="flex-row flex-wrap items-center gap-2">
                        {free > 0 && !owned ? (
                          <View className="rounded-full bg-pop-subtle px-2 py-0.5">
                            <RNText className="font-sans-bold text-xs text-on-pop">{t("journey.previews", { p: free })}</RNText>
                          </View>
                        ) : null}
                        {owned ? (
                          <RNText className="font-sans-bold text-xs text-ok-strong">
                            {done}/{chapter.lessons.length}
                          </RNText>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                  {expanded ? <ChevronUp size={18} color={colors.fgSubtle} /> : <ChevronDown size={18} color={colors.fgSubtle} />}
                </Pressable>
                {expanded
                  ? chapter.lessons.map((lesson, i) => (
                      <View key={lesson.id}>
                        {/* from the lesson title: px-4 + the 28dp tile (size-8) + gap-3 (10.5); from the chapter title for the first */}
                        <Hairline inset={i === 0 ? 14 : 52.5} />
                        <LessonRow lesson={lesson} owned={owned} done={completed.has(lesson.id)} onOpen={onOpenLesson} onPreview={onPreviewLesson} />
                      </View>
                    ))
                  : null}
              </View>
            </View>
          );
        })}
        <View className="min-h-14 flex-row items-center gap-3 rounded-xl bg-surface px-4 py-2.5">
          <View className="size-8 items-center justify-center rounded-lg bg-brand">
            <Flag size={16} color={colors.white} />
          </View>
          <RNText className="flex-1 font-sans text-sm text-fg-muted">
            <RNText className="font-sans-extrabold text-fg">{t("v4.goal")}</RNText> · {hasCertificate ? certificateTitle || t("meta.cert") : t("v4.finish")}
          </RNText>
        </View>
      </View>
    </View>
  );
}
