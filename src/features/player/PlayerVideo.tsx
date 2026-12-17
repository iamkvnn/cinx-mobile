import { useEventListener } from "expo";
import { useVideoPlayer, VideoView, type VideoTrack } from "expo-video";
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useTranslation } from "react-i18next";
import { CircleHelp, Clock, Gauge, Maximize2, MessageSquareText, RefreshCw, SlidersHorizontal } from "lucide-react-native";
import { Pressable, View } from "react-native";
import type { VideoLessonResponse } from "@/shared/types";
import { Button, Chip, Text, colors } from "@/shared/ui";
import { CueOverlay } from "./CueOverlay";
import { PlayerFullscreen } from "./PlayerFullscreen";
import { useVideoCheckpoints } from "./use-video-checkpoints";
import { useVideoTracking } from "./use-video-tracking";
import { VideoMenus } from "./VideoMenus";
import { VideoQuestionSheet, type AnswerResult } from "./VideoQuestionSheet";
import {
  capResolution,
  qualitiesOf,
  remembered,
  rememberSpeed,
  rememberSubtitle,
  seekTo,
  setRate,
  sourceOf,
  SPEEDS,
  type VideoMenu,
} from "./video-support";

export interface VideoControl {
  seek: (seconds: number) => void;
  time: () => number;
}

interface Props {
  courseId: string;
  lessonId: string;
  video: VideoLessonResponse | null;
  /** The lesson title, shown on the fullscreen stage. */
  title?: string;
  resumeSeconds: number | null;
  /** A deep link's moment (`?t=`): it wins over the saved position. */
  startAt?: number | null;
  /** The screen reads the time for notes and seeks from note chips. */
  controlRef: MutableRefObject<VideoControl | null>;
  /** After a tracking POST past 80%: progress can be refetched, the backend completes the lesson. */
  onNearlyDone?: () => void;
  onQuestions?: (info: { total: number; nextAt: number | null }) => void;
  /** Folded away (still playing) while the keyboard is up, so a note being typed has room. */
  collapsed?: boolean;
  /** Shrunk into the screen's corner: the speed, quality and caption chips and the cue overlay step aside. */
  mini?: boolean;
}

/** The lesson's HLS video: native controls, an in-app fullscreen, own subtitles, speed, quality, checkpoints and watch tracking. */
export function PlayerVideo({
  courseId,
  lessonId,
  video,
  title = "",
  resumeSeconds,
  startAt = null,
  controlRef,
  onNearlyDone,
  onQuestions,
  collapsed = false,
  mini = false,
}: Props) {
  const { t } = useTranslation("player");
  const { t: m } = useTranslation("mLearn");
  const url = video?.videoUrl;
  const player = useVideoPlayer(url ? sourceOf(url) : null, (p) => {
    p.timeUpdateEventInterval = 0.5;
    p.playbackRate = remembered.speed;
    p.keepScreenOnWhilePlaying = true;
  });

  const { positionRef, durationRef, playingRef, lastTrackedRef, track } = useVideoTracking(courseId, lessonId, onNearlyDone);
  const checkpoints = useVideoCheckpoints(courseId, lessonId, onQuestions);
  const { active, skipUpTo, dueAt } = checkpoints;
  const started = useRef(false);
  const fullscreen = useRef(false);
  const [full, setFull] = useState(false);
  const [menu, setMenu] = useState<VideoMenu>(null);
  const [speed, setSpeed] = useState(remembered.speed);
  const [qualities, setQualities] = useState<VideoTrack[]>([]);
  const [height, setHeight] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const tracks = useMemo(
    () => (video?.subtitles ?? []).filter((s) => s.fileUrl && s.status === "READY"),
    [video?.subtitles],
  );
  const [subtitle, setSubtitle] = useState<string | null>(() => {
    const saved = remembered.subtitle;
    if (saved !== undefined && (saved === null || tracks.some((s) => s.languageCode === saved))) return saved;
    return tracks.find((s) => s.isDefault)?.languageCode ?? null;
  });
  const subtitleTrack = tracks.find((s) => s.languageCode === subtitle);

  const applyStart = useCallback(() => {
    if (started.current) return;
    started.current = true;
    let start = startAt ?? resumeSeconds ?? 0;
    if (player.duration > 0) durationRef.current = player.duration;
    if (startAt === null && durationRef.current > 0 && start >= durationRef.current - 3) start = 0;
    if (start > 0) {
      positionRef.current = seekTo(player, start);
      lastTrackedRef.current = start;
    }
    skipUpTo(start);
  }, [player, startAt, resumeSeconds, skipUpTo, positionRef, durationRef, lastTrackedRef]);

  useEventListener(player, "statusChange", ({ status }) => {
    setFailed(status === "error");
    if (status === "readyToPlay") {
      applyStart();
      setQualities(qualitiesOf(player.availableVideoTracks));
    }
  });
  useEventListener(player, "sourceLoad", ({ availableVideoTracks }) => setQualities(qualitiesOf(availableVideoTracks)));
  useEventListener(player, "playingChange", ({ isPlaying }) => {
    playingRef.current = isPlaying;
    if (!isPlaying) void track(true);
  });
  useEventListener(player, "playToEnd", () => void track(true));
  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    const jumped = Math.abs(currentTime - positionRef.current) > 2;
    positionRef.current = currentTime;
    if (player.duration > 0) durationRef.current = player.duration;
    void track(jumped);
    if (active) return;
    const due = dueAt(Math.floor(currentTime));
    if (!due) return;
    player.pause();
    if (fullscreen.current) setFull(false);
    checkpoints.show(due);
  });

  useEffect(() => {
    if (player.status === "readyToPlay") applyStart();
  }, [player, applyStart]);

  useEffect(() => {
    controlRef.current = {
      seek: (seconds) => {
        positionRef.current = seekTo(player, seconds);
      },
      time: () => Math.floor(positionRef.current),
    };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef, player, positionRef]);

  async function answer(optionIds: string[]): Promise<AnswerResult> {
    const result = await checkpoints.answer(optionIds);
    if (result === "ok") player.play();
    return result;
  }

  function rewind() {
    if (!active) return;
    positionRef.current = seekTo(player, (active.timestampSeconds ?? 0) - 30);
    checkpoints.dismiss();
    player.play();
  }

  function pickSpeed(value: number) {
    rememberSpeed(value);
    setRate(player, value);
    setSpeed(value);
    setMenu(null);
  }

  function pickQuality(value: VideoTrack | null) {
    capResolution(player, value ? { width: value.size.width, height: value.size.height } : null);
    setHeight(value?.size.height ?? null);
    setMenu(null);
  }

  function pickSubtitle(language: string | null) {
    rememberSubtitle(language);
    setSubtitle(language);
    setMenu(null);
  }

  if (!url) {
    return (
      <View className="aspect-video items-center justify-center gap-2.5 bg-ink p-5">
        <View className="size-14 items-center justify-center rounded-xl bg-white/10">
          <Clock size={26} color={colors.pop} />
        </View>
        <Text className="text-center font-sans-extrabold text-lg text-white">
          {t("video.processingTitle")}
        </Text>
        <Text className="font-sans text-center text-sm leading-relaxed text-white/70">
          {t("video.processingText")}
        </Text>
      </View>
    );
  }

  return (
    <View style={collapsed ? { height: 0, overflow: "hidden" } : undefined}>
      <View className="aspect-video bg-black">
        <VideoView
          player={full ? null : player}
          style={{ flex: 1 }}
          contentFit="contain"
          nativeControls
          // a texture surface follows the corner player's size animation and rounded clip; the default surface does not
          surfaceType="textureView"
          allowsPictureInPicture
          fullscreenOptions={{ enable: false }}
        />
        {mini || failed ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("video.fullscreen")}
            hitSlop={6}
            onPress={() => {
              fullscreen.current = true;
              setFull(true);
            }}
            className="absolute right-2 top-2 size-9 items-center justify-center rounded-full bg-black/55 active:bg-black/75"
          >
            <Maximize2 size={16} color={colors.white} />
          </Pressable>
        )}
        {mini ? null : <CueOverlay player={player} track={subtitleTrack} />}
        {failed ? (
          <View className="absolute inset-0 items-center justify-center gap-2 bg-black/80 p-4">
            <Text className="font-sans text-center text-base text-white">
              {t("video.streamError")}
            </Text>
            <Button
              variant="secondary"
              icon={RefreshCw}
              label={t("video.reload")}
              onPress={() => {
                setFailed(false);
                void player.replaceAsync(sourceOf(url));
              }}
            />
          </View>
        ) : null}
        {checkpoints.active && !checkpoints.sheet ? (
          <View className="absolute inset-0 items-center justify-center bg-black/70">
            <Button
              variant="pop"
              icon={CircleHelp}
              label={m("player.video.answerQuestion")}
              onPress={() => checkpoints.setSheet(true)}
            />
          </View>
        ) : null}
      </View>

      {mini ? null : (
      <View className="flex-row items-center gap-2 border-b border-line bg-surface px-4 py-1.5">
        <Chip
          variant="tool"
          icon={Gauge}
          label={`${speed}x`}
          accessibilityLabel={t("video.speed")}
          onPress={() => setMenu("speed")}
        />
        {qualities.length > 1 ? (
          <Chip
            variant="tool"
            icon={SlidersHorizontal}
            label={height ? `${height}p` : t("video.auto")}
            accessibilityLabel={t("video.quality")}
            onPress={() => setMenu("quality")}
          />
        ) : null}
        {tracks.length > 0 ? (
          <Chip
            variant="tool"
            icon={MessageSquareText}
            label={
              subtitleTrack
                ? subtitleTrack.languageCode?.toUpperCase() || "CC"
                : "CC"
            }
            accessibilityLabel={t("video.subtitles")}
            selected={Boolean(subtitleTrack)}
            onPress={() =>
              tracks.length === 1
                ? pickSubtitle(
                    subtitleTrack ? null : (tracks[0].languageCode ?? null),
                  )
                : setMenu("subtitles")
            }
          />
        ) : null}
        {checkpoints.query.isError ? (
          <Chip
            variant="tool"
            icon={RefreshCw}
            label={m("player.video.questionsFailed")}
            onPress={() => void checkpoints.query.refetch()}
          />
        ) : null}
      </View>
      )}

      <VideoMenus
        menu={menu}
        onClose={() => setMenu(null)}
        speed={speed}
        onSpeed={pickSpeed}
        height={height}
        qualities={qualities}
        onQuality={pickQuality}
        tracks={tracks}
        subtitle={subtitle}
        subtitleOn={Boolean(subtitleTrack)}
        onSubtitle={pickSubtitle}
      />

      <PlayerFullscreen
        open={full}
        onClose={() => {
          fullscreen.current = false;
          setFull(false);
        }}
        player={player}
        title={title}
        tracks={tracks}
        track={subtitleTrack}
        onSubtitle={pickSubtitle}
        speed={speed}
        speeds={SPEEDS}
        onSpeed={pickSpeed}
      />

      {active ? (
        <VideoQuestionSheet
          key={active.id}
          open={checkpoints.sheet}
          onClose={() => checkpoints.setSheet(false)}
          question={active}
          index={Math.max(0, checkpoints.questions.findIndex((q) => q.id === active.id))}
          total={checkpoints.questions.length}
          onAnswer={answer}
          onRewind={rewind}
        />
      ) : null}
    </View>
  );
}
