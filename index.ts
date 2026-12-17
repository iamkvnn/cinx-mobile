import { registerWidgetTaskHandler } from "react-native-android-widget";

import { widgetTaskHandler } from "./src/widget/task-handler";

// The widget task must be registered before the router boots, so a widget refresh can wake the app headless.
registerWidgetTaskHandler(widgetTaskHandler);

import "expo-router/entry";
