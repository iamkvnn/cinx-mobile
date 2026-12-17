import { Alert } from "react-native";

/** A native two-button dialog as a promise: true when the confirm button was pressed. */
export function confirmDialog(opts: { title: string; message: string; confirmText: string; cancelText: string; destructive?: boolean }) {
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      opts.title,
      opts.message,
      [
        { text: opts.cancelText, style: "cancel", onPress: () => resolve(false) },
        { text: opts.confirmText, style: opts.destructive ? "destructive" : "default", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
