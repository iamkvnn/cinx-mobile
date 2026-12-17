"use no memo"; // the widget renderer calls this as a plain function; the React Compiler's memo hooks break it

import { FlexWidget, TextWidget } from "react-native-android-widget";

import { colors } from "@/shared/ui/theme";
import type { WidgetSnapshot } from "./snapshot";
import { widgetStrings as s } from "./strings";

export const WIDGET_NAME = "ContinueLearning";

const REVIEW_URI = "cinx://review";

function Chip({ label, uri, a11y }: { label: string; uri: string; a11y: string }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      accessibilityLabel={a11y}
      style={{ backgroundColor: colors.brandSubtle, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}
    >
      <TextWidget text={label} style={{ color: colors.brand, fontSize: 12, fontWeight: "700" }} />
    </FlexWidget>
  );
}

function ProgressBar({ percent }: { percent: number }) {
  const done = Math.max(0, Math.min(100, percent));
  return (
    <FlexWidget style={{ width: "match_parent", height: 6, borderRadius: 3, backgroundColor: colors.soft, flexDirection: "row" }}>
      {done > 0 ? <FlexWidget style={{ flex: done, height: "match_parent", borderRadius: 3, backgroundColor: colors.brand }} /> : null}
      {done < 100 ? <FlexWidget style={{ flex: 100 - done, height: "match_parent" }} /> : null}
    </FlexWidget>
  );
}

/** "Học tiếp" card: course, next lesson, progress, streak, and a review chip. Tapping the card opens the player. */
export function ContinueLearningWidget({ snapshot }: { snapshot: WidgetSnapshot }) {
  const root = {
    width: "match_parent",
    height: "match_parent",
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 16,
    justifyContent: "space-between",
  } as const;

  if (!snapshot.courseId) {
    return (
      <FlexWidget clickAction="OPEN_APP" accessibilityLabel={s.a11yOpenApp} style={{ ...root, alignItems: "center", justifyContent: "center" }}>
        <TextWidget text={s.empty} style={{ color: colors.fgMuted, fontSize: 14, fontWeight: "600" }} />
      </FlexWidget>
    );
  }

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: `cinx://learn/${snapshot.courseId}` }}
      accessibilityLabel={s.a11yOpenCourse}
      style={root}
    >
      <FlexWidget style={{ width: "match_parent", flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <TextWidget text={s.eyebrow} style={{ color: colors.brand, fontSize: 12, fontWeight: "700" }} />
        {snapshot.streak ? <TextWidget text={s.streak(snapshot.streak)} style={{ color: colors.warn, fontSize: 12, fontWeight: "700" }} /> : null}
      </FlexWidget>
      <FlexWidget style={{ width: "match_parent" }}>
        <TextWidget text={snapshot.courseTitle} maxLines={1} truncate="END" style={{ color: colors.fg, fontSize: 15, fontWeight: "700" }} />
        {snapshot.nextLessonTitle ? (
          <TextWidget text={snapshot.nextLessonTitle} maxLines={1} truncate="END" style={{ color: colors.fgMuted, fontSize: 12 }} />
        ) : null}
      </FlexWidget>
      <FlexWidget style={{ width: "match_parent" }}>
        <ProgressBar percent={snapshot.percent} />
        <FlexWidget style={{ width: "match_parent", flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <TextWidget text={s.progress(snapshot.percent)} style={{ color: colors.fgSubtle, fontSize: 12, fontWeight: "600" }} />
          <Chip label={s.review} uri={REVIEW_URI} a11y={s.a11yReview} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
