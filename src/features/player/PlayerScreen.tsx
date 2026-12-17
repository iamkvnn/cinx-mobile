import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpen, ChevronUp, Library, Lock, Sparkles, UsersRound } from "lucide-react-native";
import { KeyboardAvoidingView, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TutorPanel } from "@/features/assistant/TutorPanel";
import { selectCanUseAssistant, useAuthStore } from "@/features/auth";
import { QnaPanel } from "@/features/qna/QnaPanel";
import { toApiError } from "@/shared/api/errors";
import { Button, EmptyState, ErrorState, Screen, Segmented, Sheet, Skeleton, Text, colors, setSnackbarOffset } from "@/shared/ui";
import { useFocusedFieldIntoView, useKeyboardOpen } from "@/shared/ui/keyboard";
import { AnimatedView } from "@/shared/ui/styled";
import { CourseFinished } from "./finished/CourseFinished";
import { LessonBody } from "./LessonBody";
import { LessonHead } from "./LessonHead";
import { LessonNotes } from "./LessonNotes";
import { LessonTranscript, readableTracks } from "./LessonTranscript";
import { clock } from "./model";
import { PlayerBar } from "./PlayerBar";
import { PlayerJourney } from "./PlayerJourney";
import { PlayerVideo, type VideoControl } from "./PlayerVideo";
import { useMiniVideo } from "./use-mini-video";
import { usePlayerLesson } from "./use-player-lesson";

type Tab = "notes" | "qna" | "transcript";

/** Lowercase without diacritics or punctuation, so "Chuong 1" matches the generic "Chương 1" (as the web header does). */
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * /learn/[courseId]?lessonId= : the lesson player, after cinx-web's phone layout. The video (or lesson content), the
 * lesson head, the chapter outline row that opens the outline sheet, then Ghi chú / Hỏi đáp; CozX is the floating
 * button and its sheet. Progress, locks and tracking follow the web's player.
 */
export function PlayerScreen() {
  const { courseId = "", lessonId: lessonParam, t: timeParam } = useLocalSearchParams<{ courseId: string; lessonId?: string; t?: string }>();
  const { t } = useTranslation("player");
  const { t: tc } = useTranslation("campus");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // the undo snackbar sits above the pinned prev/next bar (about 64dp above the safe area)
  useFocusEffect(
    useCallback(() => {
      setSnackbarOffset(insets.bottom + 64);
      return () => setSnackbarOffset(0);
    }, [insets.bottom]),
  );
  const keyboardOpen = useKeyboardOpen();
  const canAsk = useAuthStore(selectCanUseAssistant);
  const [tab, setTab] = useState<Tab>("notes");
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  // a passage the learner asked about; the tutor sheet opens with it in the composer
  const [quote, setQuote] = useState<string>();
  const { height: windowHeight } = useWindowDimensions();
  const [videoInfo, setVideoInfo] = useState<{ total: number; nextAt: number | null }>({ total: 0, nextAt: null });
  const videoControl = useRef<VideoControl | null>(null);

  const { course, curriculum, progress, outline, byId, currentId, startAt, lesson, prev, next, content, refreshProgress, refreshLesson, onNearlyDone, markRead } = usePlayerLesson(courseId, lessonParam, timeParam);
  const miniOk = content.data?.kind === "VIDEO" && Boolean(content.data.video?.videoUrl);
  const { scrollRef, mini, onScroll, fabStyle, videoStyle, spacerStyle, onVideoLayout } = useMiniVideo(currentId, miniOk);

  // the field being typed in comes into view once the keyboard (and the folded video) settle
  useFocusedFieldIntoView(scrollRef, keyboardOpen);

  const videoTime = useCallback(() => videoControl.current?.time() ?? null, []);
  const askAbout = useCallback((passage: string) => {
    setQuote(t("ask.prompt", { title: lesson?.title ?? "", quote: passage }));
    setTutorOpen(true);
  }, [t, lesson?.title]);

  const open = useCallback((id: string) => {
    setTab("notes");
    router.setParams({ lessonId: id, t: undefined });
  }, [router]);

  const data = content.data;

  // ---------- page states ----------
  const courseError = toApiError(course.error);
  if (course.isError && (courseError?.status === 403 || courseError?.status === 400)) {
    return (
      <Screen title={t("header.outline")}>
        <EmptyState
          lucide={Lock}
          title={t("state.notEnrolled")}
          action={<Button className="mt-2" label={t("state.back")} onPress={() => router.replace(`/courses/${courseId}`)} />}
        />
      </Screen>
    );
  }
  if (course.isPending || curriculum.isPending || progress.isPending) {
    return (
      <Screen title={t("header.outline")} scroll={false}>
        <View className="aspect-video bg-ink" />
        <View className="gap-3 p-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-3 h-12 w-full" />
        </View>
      </Screen>
    );
  }
  if (course.isError || curriculum.isError || !course.data) {
    return (
      <Screen title={t("header.outline")}>
        <ErrorState onRetry={() => { void course.refetch(); void curriculum.refetch(); }} />
      </Screen>
    );
  }
  if (!lesson) {
    return (
      <Screen title={course.data.title ?? ""}>
        <EmptyState lucide={Library} title={t("state.empty")} action={<Button className="mt-2" variant="secondary" label={t("state.back")} onPress={() => router.replace(`/courses/${courseId}`)} />} />
      </Screen>
    );
  }

  const summary = progress.data?.summary;
  const total = outline.lessons.length;
  const percent = summary?.totalItems ? Math.round(((summary.completedItems ?? 0) / summary.totalItems) * 100) : total ? Math.round((outline.completed.size / total) * 100) : 0;
  const chapterSize = outline.chapters[lesson.chapter - 1]?.lessons.length ?? 0;
  const done = outline.completed.has(lesson.id);
  const lockedMissing = data?.kind === "LOCKED" ? data.missing : outline.locks.get(lesson.id);
  const isLocked = Boolean(lockedMissing?.length) || data?.kind === "LOCKED";
  const isVideo = data?.kind === "VIDEO" && !isLocked;
  const canTutor = canAsk && !isLocked;

  const rule = !data || data.kind === "LOCKED" ? null
    : done ? t("head.rule.done")
    : data.kind === "VIDEO" ? (videoInfo.total ? t("head.rule.video", { q: videoInfo.total }) : t("head.rule.videoNoQ"))
    : data.kind === "ARTICLE" ? t("head.rule.article")
    : data.kind === "ASSIGNMENT" && data.submission ? t("head.rule.submitted")
    : data.kind === "LAB" ? null
    : t("head.rule.submit");

  const body = (
    <LessonBody
      courseId={courseId}
      lesson={lesson}
      next={next}
      outline={outline}
      byId={byId}
      content={content}
      lockedMissing={lockedMissing}
      isLocked={isLocked}
      done={done}
      onAsk={canTutor ? askAbout : undefined}
      onOpen={open}
      markRead={markRead}
      onProgress={() => void refreshProgress()}
      onLessonChanged={(id) => void refreshLesson(id)}
    />
  );

  const chapter = outline.chapters[lesson.chapter - 1];
  const chapterName = chapter?.title ?? "";
  const where = chapterName && fold(chapterName) && fold(chapterName) !== fold(t("header.chapter", { c: lesson.chapter }))
    ? t("header.where", { c: lesson.chapter, b: lesson.index, n: chapterSize, chapter: chapterName })
    : t("header.whereShort", { c: lesson.chapter, b: lesson.index, n: chapterSize });

  const transcriptTracks = data?.kind === "VIDEO" ? readableTracks(data.video?.subtitles) : [];
  const shownTab: Tab = tab === "transcript" && transcriptTracks.length === 0 ? "notes" : tab;
  const tabs = [
    { value: "notes" as const, label: t("notes.title") },
    { value: "qna" as const, label: t("qna.title") },
    ...(transcriptTracks.length > 0 ? [{ value: "transcript" as const, label: t("transcript.title") }] : []),
  ];

  return (
    <Screen
      title={course.data.title ?? ""}
      subtitle={where}
      scroll={false}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tc("session.studyAtCampus")}
          onPress={() => router.navigate("/campus")}
          className="mr-2 size-10 items-center justify-center rounded-xl bg-brand-subtle active:opacity-80"
        >
          <UsersRound size={18} color={colors.brand} />
        </Pressable>
      }
    >
      {/* edge-to-edge Android no longer resizes the window for the keyboard, so both platforms pad */}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        {/* the video sits over a spacer: pinned while notes and Q&A scroll, and folding into a corner player once they have scrolled far */}
        {isVideo && data.kind === "VIDEO" ? (
          <>
            {keyboardOpen ? null : <Animated.View style={spacerStyle} />}
            {/* plain reanimated views: the className wrapper dropped the animated width, leaving the video a tiny box */}
            <Animated.View
              onLayout={onVideoLayout}
              style={[{ position: "absolute", overflow: "hidden", backgroundColor: "black", zIndex: 20, shadowColor: colors.fg, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }, videoStyle]}
            >
              <PlayerVideo
                key={lesson.id}
                courseId={courseId}
                lessonId={lesson.id}
                video={data.video}
                title={lesson.title}
                resumeSeconds={data.resumeSeconds}
                startAt={startAt}
                controlRef={videoControl}
                onNearlyDone={onNearlyDone}
                onQuestions={setVideoInfo}
                collapsed={keyboardOpen}
                mini={mini}
              />
              {mini ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("mini.expand")}
                  onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
                  className="absolute inset-0"
                />
              ) : null}
            </Animated.View>
          </>
        ) : null}
        <View className="flex-1 overflow-hidden">
          <ScrollView ref={scrollRef} key={lesson.id} keyboardShouldPersistTaps="handled" onScroll={onScroll} scrollEventThrottle={32} contentContainerClassName="pb-24">
            <View className="gap-4 px-4 pt-5">
              <LessonHead lesson={lesson} chapterSize={chapterSize} rule={rule} />
              {isVideo && videoInfo.total ? (
                <View className="rounded-2xl border border-warn bg-warn-subtle p-3.5">
                  <Text className="font-sans-extrabold text-xs tracking-wide text-warn-strong">{t("video.cardTitle", { n: videoInfo.total })}</Text>
                  <Text className="mt-1.5 font-sans-extrabold text-base">{videoInfo.nextAt !== null ? t("video.cardAt", { t: clock(videoInfo.nextAt) }) : t("video.cardAllDone")}</Text>
                  <Text className="mt-1 font-sans-medium text-sm text-fg-muted">{t("video.cardText", { n: videoInfo.total })}</Text>
                </View>
              ) : null}
              {body}
              {!isLocked ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("header.outline")}
                  onPress={() => setOutlineOpen(true)}
                  className="h-12 flex-row items-center gap-3 rounded-md bg-soft px-3.5 active:opacity-80"
                >
                  <BookOpen size={16} color={colors.brand} />
                  <Text numberOfLines={1} className="min-w-0 flex-1 font-sans-semibold text-sm">{chapterName || t("header.outline")}</Text>
                  <Text className="font-sans-medium text-sm text-fg-muted">{lesson.index}/{chapterSize}</Text>
                  <ChevronUp size={16} color={colors.fgSubtle} />
                </Pressable>
              ) : null}
            </View>
            {!isLocked ? (
              <View className="mt-2">
                <View className="mx-4 mb-4">
                  <Segmented value={shownTab} onChange={setTab} options={tabs} accessibilityLabel={t("tabsLabel")} />
                </View>
                {shownTab === "notes" ? (
                  <View className="px-4">
                    <LessonNotes courseId={courseId} lessonId={lesson.id} isVideo={isVideo} position={() => (isVideo ? videoControl.current?.time() ?? null : null)} onSeek={(s) => videoControl.current?.seek(s)} />
                  </View>
                ) : shownTab === "transcript" ? (
                  <View className="px-4">
                    <LessonTranscript tracks={transcriptTracks} time={videoTime} onSeek={(sec) => videoControl.current?.seek(sec)} onAsk={canTutor ? askAbout : undefined} />
                  </View>
                ) : (
                  <QnaPanel courseId={courseId} lessonId={lesson.id} />
                )}
              </View>
            ) : null}
          </ScrollView>
          {canTutor && !keyboardOpen ? (
            <AnimatedView className="absolute bottom-4 right-4" style={fabStyle}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("header.tutor")}
                onPress={() => { setQuote(undefined); setTutorOpen(true); }}
                className="size-12 items-center justify-center rounded-full bg-ink"
                style={{ borderBottomWidth: 3, borderBottomColor: colors.fg, shadowColor: colors.fg, shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}
              >
                <Sparkles size={22} color={colors.pop} />
              </Pressable>
            </AnimatedView>
          ) : null}
        </View>
        {keyboardOpen ? null : <PlayerBar prev={prev} next={next} onOpen={open} />}
      </KeyboardAvoidingView>

      <Sheet open={outlineOpen} onClose={() => setOutlineOpen(false)} title={t("header.outline")} detents={["half", "full"]}>
        <PlayerJourney outline={outline} currentId={lesson.id} percent={percent} onOpen={(id) => { setOutlineOpen(false); open(id); }} />
      </Sheet>
      {canTutor ? (
        <Sheet open={tutorOpen} onClose={() => { setTutorOpen(false); setQuote(undefined); }} title={t("header.tutor")}>
          <View style={{ height: Math.round(windowHeight * 0.72) }}>
            <TutorPanel
              courseId={courseId}
              lessonId={lesson.id}
              positionMs={() => Math.round((videoControl.current?.time() ?? 0) * 1000)}
              onSeek={(seconds) => videoControl.current?.seek(seconds)}
              onOpenQnA={() => { setTutorOpen(false); setQuote(undefined); setTab("qna"); }}
              initialQuestion={quote}
            />
          </View>
        </Sheet>
      ) : null}
      <CourseFinished courseId={courseId} />
    </Screen>
  );
}
