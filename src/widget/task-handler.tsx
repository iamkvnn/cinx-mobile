import type { WidgetTaskHandlerProps } from "react-native-android-widget";

import { ContinueLearningWidget, WIDGET_NAME } from "./ContinueLearningWidget";
import { loadSnapshot } from "./snapshot";

/** Headless entry the OS wakes: draw the saved snapshot. Taps use OPEN_URI, handled natively. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetInfo.widgetName !== WIDGET_NAME) return;
  if (props.widgetAction === "WIDGET_DELETED" || props.widgetAction === "WIDGET_CLICK") return;
  props.renderWidget(<ContinueLearningWidget snapshot={await loadSnapshot()} />);
}
