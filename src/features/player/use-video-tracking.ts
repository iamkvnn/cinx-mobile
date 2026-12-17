import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { VideoTrackingApi } from "@/shared/api/endpoints/learning-api";

/**
 * Watch tracking for one video: the position and duration the player reports go into refs, and the position is
 * saved at most every ten seconds while playing, and on a jump, a pause, the end, backgrounding and leaving.
 */
export function useVideoTracking(courseId: string, lessonId: string, onNearlyDone?: () => void) {
  const position = useRef(0);
  const duration = useRef(0);
  const playing = useRef(false);
  const lastTracked = useRef(0);
  const nearlyDoneSent = useRef(false);

  const track = useCallback(
    async (force = false) => {
      const second = Math.floor(position.current);
      if (second < 1) return;
      if (force ? second === lastTracked.current : !playing.current || second - lastTracked.current < 10) return;
      lastTracked.current = second;
      try {
        await VideoTrackingApi.trackVideoProgress(courseId, lessonId, { currentPosition: second });
      } catch {
        return;
      }
      if (!nearlyDoneSent.current && duration.current > 0 && second >= duration.current * 0.8) {
        nearlyDoneSent.current = true;
        onNearlyDone?.();
      }
    },
    [courseId, lessonId, onNearlyDone],
  );
  const trackRef = useRef(track);
  useEffect(() => {
    trackRef.current = track;
  }, [track]);

  // background and leaving the screen save the position (the player may be released by then, so a ref holds the time)
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") void trackRef.current(true);
    });
    return () => {
      sub.remove();
      void trackRef.current(true);
    };
  }, []);

  return { positionRef: position, durationRef: duration, playingRef: playing, lastTrackedRef: lastTracked, track };
}
