import type { VideoPlayer, VideoTrack } from "expo-video";

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

export type VideoMenu = "speed" | "subtitles" | "quality" | null;

// kept for the session, so the next lesson starts with the same speed and subtitle language
export const remembered: { speed: number; subtitle: string | null | undefined } = {
  speed: 1,
  subtitle: undefined,
};
export const rememberSpeed = (value: number) => {
  remembered.speed = value;
};
export const rememberSubtitle = (value: string | null) => {
  remembered.subtitle = value;
};

// the player is a native shared object; changes go through these so components do not mutate a hook value
export const seekTo = (p: VideoPlayer, seconds: number) => {
  p.currentTime = Math.max(0, seconds);
  return p.currentTime;
};
export const setRate = (p: VideoPlayer, rate: number) => {
  p.playbackRate = rate;
};
export const capResolution = (p: VideoPlayer, size: { width: number; height: number } | null) => {
  p.maxResolution = size;
};

/** Sorted by height, one per height: the qualities the HLS ladder offers. */
export function qualitiesOf(tracks: VideoTrack[]) {
  const seen = new Set<number>();
  return tracks
    .filter((t) => t.size.height > 0 && t.isSupported !== false)
    .sort((a, b) => b.size.height - a.size.height)
    .filter((t) => {
      if (seen.has(t.size.height)) return false;
      seen.add(t.size.height);
      return true;
    });
}

export const sourceOf = (url: string) => ({
  uri: url,
  contentType: url.includes(".m3u8") ? ("hls" as const) : ("auto" as const),
});
