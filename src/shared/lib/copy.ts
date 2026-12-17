import * as Clipboard from "expo-clipboard";
import { t } from "i18next";
import { Share } from "react-native";
import { haptic } from "@/shared/ui";
import { notify } from "@/shared/ui/snackbar";

/** Puts `text` on the clipboard and says so in a snackbar; `done` is the message (default "Đã sao chép"). */
export async function copyText(text: string, done?: string) {
  try {
    await Clipboard.setStringAsync(text);
    haptic.tap();
    notify(done ?? t("copy.done", { ns: "mEngage" }));
  } catch {
    notify(t("copy.failed", { ns: "mEngage" }));
  }
}

/** Opens the native share sheet; a dismissed sheet is not an error. */
export async function shareText(message: string) {
  try {
    await Share.share({ message });
  } catch {
    // dismissed or unavailable
  }
}
