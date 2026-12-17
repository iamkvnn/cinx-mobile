import { useQuery } from "@tanstack/react-query";
import { useEventListener } from "expo";
import type { VideoPlayer } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { SubtitleTrackResponse } from "@/shared/types";
import { Text } from "@/shared/ui";
import { cueAt, parseSubtitles, type Cue } from "./subtitles";

interface Props {
  player: VideoPlayer;
  track?: SubtitleTrackResponse;
  /** The fullscreen stage: bigger text, and `bottom` lifts the cue over the controls. */
  large?: boolean;
  bottom?: number;
}

/** The active cue over the video's lower edge; it listens to the player itself so only a cue change re-renders. */
export function CueOverlay({ player, track, large = false, bottom }: Props) {
  const file = track?.fileUrl;
  const cues = useQuery({
    queryKey: ["player", "subtitle", file],
    enabled: Boolean(file),
    staleTime: Infinity,
    retry: 1,
    queryFn: async (): Promise<Cue[]> => {
      const res = await fetch(file!);
      if (!res.ok) throw new Error(`subtitle ${res.status}`);
      return parseSubtitles(await res.text());
    },
  });
  const [text, setText] = useState<string | null>(null);
  const hint = useRef(0);
  const list = cues.data;

  const sync = useCallback(
    (time: number) => {
      if (!list?.length) {
        setText(null);
        return;
      }
      const hit = cueAt(list, time, hint.current);
      hint.current = hit.index;
      setText(hit.cue?.text ?? null);
    },
    [list],
  );

  useEffect(() => {
    // not synchronous: the cue of a paused video shows as soon as the file is parsed or the language changes
    const id = setTimeout(() => sync(player.currentTime), 0);
    return () => clearTimeout(id);
  }, [player, sync]);
  useEventListener(player, "timeUpdate", ({ currentTime }) => sync(currentTime));

  if (!text) return null;
  return (
    <View pointerEvents="none" className={`absolute inset-x-0 items-center ${large ? "px-12" : "bottom-12 px-4"}`} style={bottom === undefined ? undefined : { bottom }}>
      <Text className={`font-sans rounded-sm bg-black/75 px-2 py-1 text-center text-white ${large ? "text-lg leading-6" : "text-sm leading-5"}`}>{text}</Text>
    </View>
  );
}
