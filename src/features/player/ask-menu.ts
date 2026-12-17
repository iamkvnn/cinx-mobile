import { Alert } from "react-native";
import type { TFunction } from "i18next";

/** The long-press menu on a passage: there is no clipboard here, so its one action is to ask CozX about the quote. */
export function askMenu(t: TFunction<"player">, quote: string, onAsk: (quote: string) => void) {
  const text = quote.replace(/\s+/g, " ").trim();
  if (text.length < 3) return;
  Alert.alert(t("ask.button"), text.length > 180 ? `${text.slice(0, 177)}…` : text, [
    { text: t("ask.cancel"), style: "cancel" },
    { text: t("ask.button"), onPress: () => onAsk(text.slice(0, 600)) },
  ]);
}
