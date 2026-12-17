import { useEventListener } from "expo";
import { StatusBar } from "expo-status-bar";
import { VideoView, type VideoPlayer } from "expo-video";
import { Check, Gauge, MessageSquareText, Minimize2, Pause, Play, RectangleHorizontal, RectangleVertical, RotateCcw, RotateCw, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, PanResponder, Pressable, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SubtitleTrackResponse } from "@/shared/types";
import { Text, colors } from "@/shared/ui";
import { CueOverlay } from "./CueOverlay";
import { clock } from "./model";

interface Props {
  open: boolean;
  onClose: () => void;
  player: VideoPlayer;
  title: string;
  /** The ready subtitle tracks and the chosen one, as the inline player holds them. */
  tracks: SubtitleTrackResponse[];
  track?: SubtitleTrackResponse;
  onSubtitle: (language: string | null) => void;
  speed: number;
  speeds: number[];
  onSpeed: (value: number) => void;
}

type Menu = "speed" | "subtitles" | null;

// the player is a native shared object: changes go through here so components do not mutate a hook value
const seekTo = (p: VideoPlayer, seconds: number) => {
  p.currentTime = Math.max(0, seconds);
  return p.currentTime;
};

/**
 * The in-app fullscreen: the same player on a black stage with its own controls, so the subtitle overlay stays on top
 * (the native fullscreen hides anything drawn by the app). The app is locked to portrait and has no orientation
 * module, so landscape is the stage turned a quarter; the rotate button toggles it.
 */
export function PlayerFullscreen({ open, onClose, ...rest }: Props) {
  return (
    <Modal visible={open} animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent supportedOrientations={["portrait", "landscape"]}>
      {open ? <Stage onClose={onClose} {...rest} /> : null}
    </Modal>
  );
}

function Stage({ onClose, player, title, tracks, track, onSubtitle, speed, speeds, onSpeed }: Omit<Props, "open">) {
  const { t } = useTranslation("player");
  const { t: m } = useTranslation("mLearn");
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [landscape, setLandscape] = useState(true);
  const [controls, setControls] = useState(true);
  const [menu, setMenu] = useState<Menu>(null);
  const [playing, setPlaying] = useState(player.playing);
  const [time, setTime] = useState(player.currentTime);
  const [duration, setDuration] = useState(player.duration);
  const [scrub, setScrub] = useState<number | null>(null);
  const [nudge, setNudge] = useState(0);
  const [barWidth, setBarWidth] = useState(1);

  useEventListener(player, "playingChange", ({ isPlaying }) => setPlaying(isPlaying));
  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    setTime(currentTime);
    if (player.duration > 0) setDuration(player.duration);
  });

  // the controls fold away while playing; any touch on them starts the count again
  useEffect(() => {
    if (!controls || !playing || menu || scrub !== null) return;
    const id = setTimeout(() => setControls(false), 3500);
    return () => clearTimeout(id);
  }, [controls, playing, menu, scrub, nudge]);

  const bump = () => setNudge((n) => n + 1);
  const skip = (delta: number) => {
    const end = player.duration > 0 ? player.duration : Number.MAX_SAFE_INTEGER;
    setTime(seekTo(player, Math.min(player.currentTime + delta, end)));
    bump();
  };

  // a downward swipe leaves, as the native fullscreen does; the seek bar refuses to hand over its touches
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => g.dy > 16 && g.dy > Math.abs(g.dx) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 90 || g.vy > 1.2) onClose();
        },
      }),
    [onClose],
  );

  const seekBar = useMemo(
    () =>
      seekResponder(barWidth, setScrub, (ratio) => {
        if (player.duration > 0) setTime(seekTo(player, ratio * player.duration));
      }),
    [barWidth, player],
  );

  const onRoot = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  // turned a quarter: the stage is as wide as the screen is tall, and its left edge is the screen's top
  const stage = landscape
    ? { position: "absolute" as const, width: size.h, height: size.w, left: (size.w - size.h) / 2, top: (size.h - size.w) / 2, transform: [{ rotate: "90deg" }] }
    : { flex: 1 };
  const pad = landscape
    ? { paddingLeft: Math.max(insets.top, 16), paddingRight: Math.max(insets.bottom, 16), paddingTop: 12, paddingBottom: 12 }
    : { paddingLeft: 16, paddingRight: 16, paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) };

  const shown = scrub !== null ? scrub : duration > 0 ? time / duration : 0;
  const label = scrub !== null && duration > 0 ? scrub * duration : time;
  const pick = (action: () => void) => {
    action();
    setMenu(null);
    bump();
  };

  return (
    <View className="flex-1 bg-black" onLayout={onRoot} {...swipe.panHandlers}>
      <StatusBar hidden />
      {size.w > 0 ? (
        <View style={stage}>
          <VideoView
            player={player}
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            contentFit="contain"
            nativeControls={false}
            // a texture surface follows the quarter turn; the default surface ignores transforms
            surfaceType="textureView"
            fullscreenOptions={{ enable: false }}
          />
          <Pressable accessibilityLabel={t("video.player")} onPress={() => { setMenu(null); setControls((v) => !v); }} className="absolute inset-0" />
          <CueOverlay player={player} track={track} large bottom={controls ? 84 + pad.paddingBottom : 24 + pad.paddingBottom} />

          {controls ? (
            <View pointerEvents="box-none" className="absolute inset-0 justify-between" style={pad}>
              <View className="flex-row items-center gap-2 rounded-xl bg-black/55 px-2 py-1.5">
                <RoundButton label={t("video.exitFullscreen")} icon={Minimize2} onPress={onClose} />
                <Text numberOfLines={1} className="min-w-0 flex-1 font-sans-bold text-sm text-white">{title}</Text>
                {tracks.length > 0 ? (
                  <Pill
                    icon={MessageSquareText}
                    label={track ? track.languageCode?.toUpperCase() || "CC" : "CC"}
                    a11y={t("video.subtitles")}
                    on={Boolean(track)}
                    onPress={() => {
                      bump();
                      if (tracks.length === 1) onSubtitle(track ? null : (tracks[0].languageCode ?? null));
                      else setMenu(menu === "subtitles" ? null : "subtitles");
                    }}
                  />
                ) : null}
                <Pill icon={Gauge} label={`${speed}x`} a11y={t("video.speed")} onPress={() => { bump(); setMenu(menu === "speed" ? null : "speed"); }} />
                <RoundButton label={m("player.video.rotate")} icon={landscape ? RectangleVertical : RectangleHorizontal} onPress={() => { setLandscape((v) => !v); bump(); }} />
              </View>

              {menu ? (
                <View className="absolute min-w-40 overflow-hidden rounded-xl bg-black/85" style={{ right: pad.paddingRight, top: pad.paddingTop + 56 }}>
                  {menu === "speed" ? (
                    speeds.map((s) => <MenuRow key={s} label={`${s}x`} on={s === speed} onPress={() => pick(() => onSpeed(s))} />)
                  ) : (
                    <>
                      <MenuRow label={t("video.subtitlesOff")} on={!track} onPress={() => pick(() => onSubtitle(null))} />
                      {tracks.map((s) => (
                        <MenuRow key={s.id ?? s.fileUrl} label={s.displayName || s.languageCode || ""} on={track?.languageCode === s.languageCode} onPress={() => pick(() => onSubtitle(s.languageCode ?? null))} />
                      ))}
                    </>
                  )}
                </View>
              ) : null}

              <View className="flex-row items-center justify-center gap-6" pointerEvents="box-none">
                <RoundButton big label={t("video.rewind")} icon={RotateCcw} onPress={() => skip(-10)} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={playing ? t("video.pause") : t("video.play")}
                  onPress={() => { if (playing) player.pause(); else player.play(); bump(); }}
                  className="size-16 items-center justify-center rounded-full bg-white/90 active:opacity-80"
                >
                  {playing ? <Pause size={28} color={colors.ink} fill={colors.ink} /> : <Play size={28} color={colors.ink} fill={colors.ink} />}
                </Pressable>
                <RoundButton big label={m("player.video.forward")} icon={RotateCw} onPress={() => skip(10)} />
              </View>

              <View className="flex-row items-center gap-3 rounded-xl bg-black/55 px-3">
                <Text className="w-12 font-sans-bold text-xs text-white">{clock(Math.floor(label))}</Text>
                <View
                  accessibilityRole="adjustable"
                  accessibilityLabel={t("video.progress")}
                  className="h-11 flex-1 justify-center"
                  onLayout={(e) => setBarWidth(Math.max(1, e.nativeEvent.layout.width))}
                  {...seekBar.panHandlers}
                >
                  <View pointerEvents="none" className="h-1 rounded-full bg-white/30">
                    <View className="h-1 rounded-full bg-pop" style={{ width: `${shown * 100}%` }} />
                    <View className="absolute -top-1.5 size-4 rounded-full bg-white" style={{ left: `${shown * 100}%`, marginLeft: -8 }} />
                  </View>
                </View>
                <Text className="w-12 text-right font-sans-bold text-xs text-white">{clock(Math.floor(duration))}</Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Touch handling of the seek bar: it reports the ratio while dragging and keeps its touches until released. */
function seekResponder(width: number, onScrub: (ratio: number | null) => void, onSeek: (ratio: number) => void) {
  const ratioAt = (x: number) => Math.min(1, Math.max(0, x / width));
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => onScrub(ratioAt(e.nativeEvent.locationX)),
    onPanResponderMove: (e) => onScrub(ratioAt(e.nativeEvent.locationX)),
    onPanResponderRelease: (e) => {
      onSeek(ratioAt(e.nativeEvent.locationX));
      onScrub(null);
    },
    onPanResponderTerminate: () => onScrub(null),
  });
}

function RoundButton({ icon: Glyph, label, onPress, big = false }: { icon: typeof X; label: string; onPress: () => void; big?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} className={`items-center justify-center rounded-full active:bg-white/20 ${big ? "size-12 bg-black/50" : "size-10"}`}>
      <Glyph size={big ? 22 : 20} color={colors.white} />
    </Pressable>
  );
}

function Pill({ icon: Glyph, label, a11y, on, onPress }: { icon: typeof X; label: string; a11y: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} hitSlop={4} onPress={onPress} className={`h-9 flex-row items-center gap-1.5 rounded-md px-2.5 ${on ? "bg-white/90" : "bg-white/15 active:bg-white/25"}`}>
      <Glyph size={15} color={on ? colors.ink : colors.white} />
      <Text className={`font-sans-bold text-xs ${on ? "text-ink" : "text-white"}`}>{label}</Text>
    </Pressable>
  );
}

function MenuRow({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} className="min-h-11 flex-row items-center justify-between gap-4 px-4 active:bg-white/15">
      <Text className={`text-sm text-white ${on ? "font-sans-extrabold" : "font-sans-semibold"}`}>{label}</Text>
      {on ? <Check size={16} color={colors.pop} /> : null}
    </Pressable>
  );
}
