import { useEffect, useEffectEvent } from "react";
import type { ViewStyle } from "react-native";
import Rive, { AutoBind, Fit, useRive, type RiveRef } from "rive-react-native";

export type RiveHandle = RiveRef;

/**
 * One Rive file's canvas, bound to its default view model. `onReady` gets the handle once the file has loaded, and
 * from then on the view model is driven by name: `setBoolean`, `setNumber` and `trigger`, as the web does.
 */
export function RiveCanvas({ source, artboard, machine, style, onReady }: { source: number; artboard: string; machine: string; style?: ViewStyle; onReady: (rive: RiveHandle) => void }) {
  const [setRef, rive] = useRive();
  const ready = useEffectEvent(onReady);
  useEffect(() => {
    if (rive) ready(rive);
  }, [rive]);
  return <Rive ref={setRef} source={source} artboardName={artboard} stateMachineName={machine} dataBinding={AutoBind(true)} fit={Fit.Contain} style={style} />;
}
