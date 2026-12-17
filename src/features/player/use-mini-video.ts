import { useCallback, useEffect, useRef, useState } from "react";
import { useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

// the video folds into this corner player once the lesson has scrolled this far (and comes back before 40% of it)
const MINI_W = 176;
const MINI_GAP = 8;
const MINI_EDGE = 12;

/**
 * The scroll-driven chrome of the player: the pinned video folding into a corner player (`miniP` runs 0, full width in
 * place, to 1, the corner; `fullH` is the full player's height) and the floating CozX button that steps aside while
 * reading down and comes back on the way up.
 */
export function useMiniVideo(currentId: string | undefined, miniOk: boolean) {
  const { width: windowWidth } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const fabShown = useSharedValue(1);
  const fabStyle = useAnimatedStyle(() => ({ opacity: fabShown.get(), transform: [{ translateY: (1 - fabShown.get()) * 96 }] }));
  const reduceMotion = useReducedMotion();
  const miniP = useSharedValue(0);
  const fullH = useSharedValue(0);
  const [miniState, setMiniState] = useState({ id: "", on: false });
  const mini = miniOk && miniState.on && miniState.id === currentId;
  const miniRef = useRef(false);

  useEffect(() => {
    miniRef.current = mini;
    miniP.set(withTiming(mini ? 1 : 0, { duration: reduceMotion ? 0 : 240 }));
  }, [mini, miniP, reduceMotion]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const dy = y - scrollY.current;
      scrollY.current = y;
      if (miniOk && currentId && fullH.get() > 0) {
        const fold = fullH.get() * 0.5;
        // the same answer keeps the same state object, so a scroll event inside a zone renders nothing
        if (!miniRef.current && y > fold) setMiniState((now) => (now.on && now.id === currentId ? now : { id: currentId, on: true }));
        else if (miniRef.current && y < fold * 0.4) setMiniState((now) => (!now.on && now.id === currentId ? now : { id: currentId, on: false }));
      }
      if (Math.abs(dy) < 6) return;
      const show = dy < 0 || y < 40 ? 1 : 0;
      if (fabShown.get() !== show) fabShown.set(withTiming(show, { duration: 180 }));
    },
    [fabShown, fullH, miniOk, currentId],
  );
  const videoStyle = useAnimatedStyle(() => {
    const p = miniP.get();
    return { width: windowWidth - (windowWidth - MINI_W) * p, top: MINI_GAP * p, right: MINI_EDGE * p, borderRadius: 12 * p, elevation: 10 * p };
  });
  const spacerStyle = useAnimatedStyle(() => ({ height: fullH.get() * (1 - miniP.get()) }));
  const onVideoLayout = (e: LayoutChangeEvent) => {
    if (!miniRef.current) fullH.set(e.nativeEvent.layout.height);
  };

  return { scrollRef, mini, onScroll, fabStyle, videoStyle, spacerStyle, onVideoLayout };
}
