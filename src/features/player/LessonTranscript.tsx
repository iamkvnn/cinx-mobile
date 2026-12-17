import { useQuery } from "@tanstack/react-query";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance } from "react-native";
import type { SubtitleTrackResponse } from "@/shared/types";
import { ErrorState, Hairline, ListSkeleton, Text, haptic } from "@/shared/ui";
import { askMenu } from "./ask-menu";
import { clock } from "./model";
import { parseSubtitles } from "./subtitles";

/** The tracks a learner can read: READY with a file (the rule the video's own captions use). */
export const readableTracks = (tracks?: SubtitleTrackResponse[]) => (tracks ?? []).filter((track) => track.fileUrl && track.status === "READY");

// after the learner scrolls the list by hand, the active line stops pulling it back for this long
const HOLD_MS = 5000;
const HEIGHT = 380;

interface Props {
  tracks: SubtitleTrackResponse[];
  /** The video's current second. */
  time: () => number | null;
  onSeek?: (seconds: number) => void;
  /** Long-press a line: send it to the tutor. Absent when the learner cannot use the tutor. */
  onAsk?: (quote: string) => void;
}

/** The subtitle cues as a list: the line being spoken is highlighted and kept in view, a tap seeks the video there. */
export function LessonTranscript({ tracks, time, onSeek, onAsk }: Props) {
  const { t } = useTranslation("player");
  const track = tracks.find((tr) => tr.isDefault) ?? tracks[0];
  const url = track?.fileUrl;
  const scroller = useRef<ScrollViewInstance>(null);
  const rows = useRef<{ y: number; h: number }[]>([]);
  const heldUntil = useRef(0);
  // the index of the line being spoken: the only state the timer moves, so a tick that stays on a line renders nothing
  const [active, setActive] = useState(-1);

  const cues = useQuery({
    queryKey: ["player", "transcript", url],
    enabled: Boolean(url),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await fetch(url!);
      if (!res.ok) throw new Error(`transcript ${res.status}`);
      return parseSubtitles(await res.text());
    },
  });
  const list = useMemo(() => cues.data ?? [], [cues.data]);

  useEffect(() => {
    const id = setInterval(() => {
      const now = time();
      // the last cue that has started: the line stays lit through the gap before the next one
      let found = -1;
      if (now !== null) for (let i = 0; i < list.length && list[i].start <= now; i += 1) found = i;
      setActive(found);
    }, 500);
    return () => clearInterval(id);
  }, [time, list]);

  const keepLayout = useCallback((index: number, e: LayoutChangeEvent) => {
    rows.current[index] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
  }, []);

  useEffect(() => {
    const row = rows.current[active];
    if (!row || Date.now() < heldUntil.current) return;
    scroller.current?.scrollTo({ y: Math.max(0, row.y - HEIGHT / 2 + row.h / 2), animated: true });
  }, [active]);

  if (cues.isPending) return <ListSkeleton rows={4} />;
  if (cues.isError) return <ErrorState message={t("transcript.failed")} onRetry={() => void cues.refetch()} />;

  return (
    <View accessibilityLabel={t("transcript.label")} className="overflow-hidden rounded-xl bg-surface" style={{ height: Math.min(HEIGHT, Math.max(120, list.length * 56)) }}>
      <ScrollView
        ref={scroller}
        nestedScrollEnabled
        onScrollBeginDrag={() => { heldUntil.current = Date.now() + HOLD_MS; }}
      >
        {list.map((cue, i) => (
          <CueRow key={`${cue.start}-${i}`} index={i} start={cue.start} text={cue.text} on={i === active} onSeek={onSeek} onAsk={onAsk} onLayout={keepLayout} />
        ))}
      </ScrollView>
    </View>
  );
}

interface CueRowProps {
  index: number;
  start: number;
  text: string;
  on: boolean;
  onSeek?: (seconds: number) => void;
  onAsk?: (quote: string) => void;
  onLayout: (index: number, e: LayoutChangeEvent) => void;
}

/** One cue. Memoised: when the spoken line moves on, two rows render, not the whole transcript. */
const CueRow = memo(function CueRow({ index, start, text, on, onSeek, onAsk, onLayout }: CueRowProps) {
  const { t } = useTranslation("player");
  return (
    <View onLayout={(e) => onLayout(index, e)}>
      {index > 0 ? <Hairline inset={68} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("transcript.seek", { t: clock(start) })}: ${text}`}
        accessibilityState={{ selected: on }}
        disabled={!onSeek && !onAsk}
        onPress={() => onSeek?.(start)}
        onLongPress={onAsk ? () => { haptic.tap(); askMenu(t, text, onAsk); } : undefined}
        className={`flex-row items-start gap-3 px-3 py-2.5 ${on ? "bg-brand-subtle" : "active:bg-soft"}`}
      >
        <Text className={`mt-0.5 w-11 font-sans-extrabold text-xs ${on ? "text-brand" : "text-fg-subtle"}`}>{clock(start)}</Text>
        <Text className={`min-w-0 flex-1 text-sm leading-normal ${on ? "font-sans-bold text-fg" : "font-sans-medium text-fg-muted"}`}>{text}</Text>
      </Pressable>
    </View>
  );
});
