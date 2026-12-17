import { useEffect, useState, type RefObject } from "react";
import { Keyboard, Platform, TextInput, type ScrollViewInstance } from "react-native";

/** True while the soft keyboard is up. */
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/**
 * Once the keyboard is up and the layout has settled, scrolls the field being typed in into view, with `above` dp of
 * context over it. Edge-to-edge Android does not resize the window, so nothing else brings the field up.
 */
export function useFocusedFieldIntoView(scrollRef: RefObject<ScrollViewInstance | null>, open: boolean, above = 72) {
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const inner = scrollRef.current?.getInnerViewRef();
      if (input && inner) input.measureLayout(inner, (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - above), animated: true }));
    }, 80);
    return () => clearTimeout(id);
  }, [open, scrollRef, above]);
}
