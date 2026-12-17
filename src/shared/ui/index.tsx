import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react-native";
import { Children, createContext, Fragment, isValidElement, useContext, useRef, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  type PressableProps,
  type ScrollViewInstance,
  type ScrollViewProps,
  type TextProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import { SafeAreaView } from "@/shared/ui/styled";
import Animated, { useSharedValue, type SharedValue } from "react-native-reanimated";
import { useFocusedFieldIntoView, useKeyboardOpen } from "./keyboard";
import { Appear, haptic, PressableScale, usePulse } from "./motion";
import { colors } from "./theme";
import { TopEdgeContext, useCollapse } from "./collapsing-header";
import { DetentSheet, type Detent } from "./sheet-detents";
import { MorphLoader } from "./morph-loader";
import { withDefaults } from "./text";

export { Appear, haptic, PressableScale } from "./motion";
export { useTopEdge, useTopEdgeStyle } from "./collapsing-header";
export { Text } from "./text";
export { Segmented, type SegmentedOption } from "./segmented";
export { RollingNumber } from "./rolling-number";
export { MorphLoader } from "./morph-loader";
export { ActivityRings, type Ring } from "./activity-rings";
export { Heatmap, type HeatmapDay } from "./heatmap";
export { SwipeRow, type SwipeAction } from "./swipe-row";
export { SnackbarHost, setSnackbarOffset, useUndoable, type Undoable } from "./snackbar";
export { Glass } from "./glass";
export { Chip, type ChipVariant } from "./chip";
export { Notice, type NoticeTone } from "./notice";
export type { Detent } from "./sheet-detents";

/**
 * The app's primitives, drawn after cinx-web's learner UI (src/shared/ui and the learner pages): Plus Jakarta Sans,
 * the pressed-edge "tactile" primary, rounded-xl cards with a line ring, the Lucide icon set.
 */

export type IconName = ComponentProps<typeof Ionicons>["name"];
export type { LucideIcon };

export { alpha, colors } from "./theme";

/** An icon: a Lucide component (as on cinx-web), or an Ionicons name. */
export function Icon({ name, icon: L, size = 20, color = colors.fg, strokeWidth = 2 }: { name?: IconName; icon?: LucideIcon; size?: number; color?: string; strokeWidth?: number }) {
  if (L) return <L size={size} color={color} strokeWidth={strokeWidth} />;
  return <Ionicons name={name ?? "ellipse-outline"} size={size} color={color} />;
}


/** A page heading: extra bold, tight, as the learner pages' h1. */
export function Title({ className = "", ...props }: TextProps & { className?: string }) {
  return <RNText className={withDefaults(className, "font-sans-extrabold", "text-2xl", "text-fg", "tracking-tight")} {...props} />;
}

/** The cinx mark: the path curve on a rounded square, with the wordmark (cinx-web LearnMark). */
export function Logo({ size = 30, wordmark = true, color = colors.brand }: { size?: number; wordmark?: boolean; color?: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <Svg width={size} height={size} viewBox="0 0 32 32">
        <Rect width="32" height="32" rx="10" fill={color} />
        <Path d="M9 21.5c3.2 0 3.6-11 7-11s3.8 11 7 11" fill="none" stroke={colors.white} strokeWidth={3.2} strokeLinecap="round" />
      </Svg>
      {wordmark ? (
        <RNText className="font-sans-extrabold text-2xl tracking-tighter" style={{ color }}>
          cinx
        </RNText>
      ) : null}
    </View>
  );
}

type ScreenProps = ScrollViewProps & {
  children: ReactNode;
  /** false: the children manage their own scrolling (a FlatList). */
  scroll?: boolean;
  /** Draws a header with a back arrow and this title. */
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  /** A bar of its own above the body (the tab screens' TopBar). */
  top?: ReactNode;
  /** With `top` and `scroll={false}`: the list's scroll offset from `useTopEdge`, for the bar's edge. */
  edge?: SharedValue<number>;
  /** With `title` and `scroll`: the title is large at the top of the content and folds into the bar as it scrolls away. */
  largeTitle?: boolean;
  className?: string;
};

/** A screen body on the canvas colour, inside the safe area. */
/** The screen's sections, with fragments opened up so each part gets the gap and its own entrance. */
function sections(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement(child) && child.type === Fragment ? sections((child as ReactElement<{ children?: ReactNode }>).props.children) : [child],
  );
}

/** The room the floating tab bar takes at the bottom of a tab screen (0 on stacked screens); the tabs layout provides it. */
export const TabBarInsetContext = createContext(0);
export const useTabBarInset = () => useContext(TabBarInsetContext);

export function Screen({ children, scroll = true, title, subtitle, right, top, edge: listEdge, largeTitle, className = "", ...props }: ScreenProps) {
  const tabInset = useTabBarInset();
  const scrollRef = useRef<ScrollViewInstance>(null);
  useFocusedFieldIntoView(scrollRef, useKeyboardOpen());
  const collapse = useCollapse(title ?? "");
  const edge = useSharedValue(0);
  const large = Boolean(largeTitle && title && scroll);
  const LargeTitle = collapse.LargeTitle;
  const onScroll =
    large || top
      ? (e: Parameters<NonNullable<ScrollViewProps["onScroll"]>>[0]) => {
          if (large) collapse.onScroll(e);
          if (top) edge.set(e.nativeEvent.contentOffset.y);
          props.onScroll?.(e);
        }
      : undefined;
  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top"]}>
      <TopEdgeContext value={top ? (listEdge ?? edge) : null}>
      {top}
      {title ? <Header title={title} subtitle={subtitle} right={right} collapse={large ? collapse : undefined} /> : null}
      {scroll ? (
        <KeyboardAvoidingView behavior="padding" className="flex-1">
          <ScrollView
            ref={scrollRef}
            contentContainerClassName={`gap-4 px-4 ${large ? "pt-1" : "pt-4"} ${className}`}
            contentContainerStyle={{ paddingBottom: 40 + tabInset }}
            {...props}
            {...(onScroll ? { scrollEventThrottle: 16, onScroll } : null)}
          >
            {large ? <LargeTitle /> : null}
            {sections(children).map((child, i) => (
              <Appear key={`${i}:${(isValidElement(child) && child.key) || ""}`} index={i}>
                {child}
              </Appear>
            ))}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View className={`flex-1 ${className}`}>{children}</View>
      )}
      </TopEdgeContext>
    </SafeAreaView>
  );
}

type HeaderCollapse = Pick<ReturnType<typeof useCollapse>, "titleStyle" | "barStyle">;

/**
 * For a screen with `scroll={false}` that owns a FlatList and wants a large title: pass `onScroll` and
 * `scrollEventThrottle` to the list, `LargeTitle` as its ListHeaderComponent, and render `header` above it.
 */
export function useCollapsingHeader(title: string, options: { subtitle?: string; right?: ReactNode } = {}) {
  const collapse = useCollapse(title);
  const header = <Header title={title} subtitle={options.subtitle} right={options.right} collapse={collapse} />;
  return {
    onScroll: collapse.onScroll,
    scrollEventThrottle: collapse.scrollEventThrottle,
    LargeTitle: collapse.LargeTitle,
    headerTitleStyle: collapse.titleStyle,
    headerBarStyle: collapse.barStyle,
    header,
  };
}

/**
 * A stacked screen's bar: back arrow, title (and a second line), actions; as the player's top bar on the web.
 * With `collapse` (a large-title screen) the title starts hidden and the bar starts on the canvas, with no edge.
 */
export function Header({ title, subtitle, right, collapse }: { title: string; subtitle?: string; right?: ReactNode; collapse?: HeaderCollapse }) {
  const router = useRouter();
  const inner = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        // a deep link can open a stacked screen with nothing under it: back then lands on Home
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        className="size-10 items-center justify-center rounded-md active:bg-soft"
      >
        <ChevronLeft size={22} color={colors.fgMuted} />
      </Pressable>
      {collapse ? (
        <Animated.View style={[{ flex: 1 }, collapse.titleStyle]}>
          <RNText numberOfLines={1} className="font-sans-extrabold text-base text-fg">
            {title}
          </RNText>
          {subtitle ? (
            <RNText numberOfLines={1} className="font-sans text-xs text-fg-muted">
              {subtitle}
            </RNText>
          ) : null}
        </Animated.View>
      ) : (
        <View className="flex-1">
          <RNText numberOfLines={1} className="font-sans-extrabold text-base text-fg">
            {title}
          </RNText>
          {subtitle ? (
            <RNText numberOfLines={1} className="font-sans text-xs text-fg-muted">
              {subtitle}
            </RNText>
          ) : null}
        </View>
      )}
      {right}
    </>
  );
  if (collapse) {
    return (
      // plain reanimated views: the NativeWind-wrapped one drops animated styles on a re-render (a new subtitle)
      <Animated.View style={[{ borderBottomWidth: StyleSheet.hairlineWidth }, collapse.barStyle]}>
        <View className="h-16 flex-row items-center gap-1 px-2">{inner}</View>
      </Animated.View>
    );
  }
  return <View className="h-16 flex-row items-center gap-1 border-b border-line bg-canvas px-2">{inner}</View>;
}

export type ButtonVariant = "primary" | "tactile" | "pop" | "secondary" | "soft" | "ghost" | "ok" | "danger" | "dangerSoft" | "link";

type ButtonProps = Omit<PressableProps, "children"> & {
  label: string;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  /** A Lucide icon component, or an Ionicons name. */
  icon?: IconName | LucideIcon;
  /** Drawn after the label (a chevron on "next"). */
  iconRight?: LucideIcon;
  loading?: boolean;
  className?: string;
  textClassName?: string;
};

// box, text class, icon colour, pressed-edge colour (tactile looks only)
const BUTTON: Record<ButtonVariant, [string, string, string, string?]> = {
  primary: ["bg-brand", "text-on-brand", colors.white],
  tactile: ["bg-brand", "text-on-brand font-sans-extrabold", colors.white, colors.brandDepth],
  pop: ["bg-pop", "text-on-pop font-sans-extrabold", colors.onPop, colors.popDepth],
  secondary: ["border border-line bg-surface", "text-fg", colors.fg],
  soft: ["bg-brand-subtle", "text-brand", colors.brand],
  ghost: ["", "text-fg-muted", colors.fgMuted],
  ok: ["bg-ok-strong", "text-white", colors.white],
  danger: ["bg-bad-strong", "text-white", colors.white],
  dangerSoft: ["bg-bad-subtle", "text-bad-strong", colors.bad],
  link: ["px-0", "text-brand", colors.brand],
};
const SIZE = { sm: ["h-8 rounded-sm px-3", "text-sm", 14], md: ["h-11 rounded-md px-4", "text-base", 16], lg: ["h-13 rounded-md px-5", "text-lg", 20] } as const;

/** The one button, after cinx-web's: `tactile` (and `pop`) carry the 4 px pressed edge that sinks on press. */
export function Button({ label, variant = "primary", size = "md", icon, iconRight: Right, loading, disabled, className = "", textClassName = "", ...props }: ButtonProps) {
  const [box, text, iconColor, depth] = BUTTON[variant];
  const [sizeBox, sizeText, iconSize] = SIZE[size];
  const off = disabled || loading;
  const L = typeof icon === "string" ? undefined : icon;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      className={`${off ? "opacity-50" : ""} ${className}`}
      {...props}
      onPress={(e) => {
        if (depth) haptic.tap();
        props.onPress?.(e);
      }}
    >
      {({ pressed }) => (
        <View
          className={`flex-row items-center justify-center gap-2 ${sizeBox} ${box} ${pressed && !depth ? "opacity-85" : ""}`}
          style={depth ? { borderBottomWidth: pressed ? 1 : 4, borderBottomColor: depth, marginTop: pressed ? 3 : 0 } : undefined}
        >
          {loading ? (
            <ActivityIndicator color={iconColor} />
          ) : icon ? (
            <Icon icon={L} name={typeof icon === "string" ? icon : undefined} size={iconSize} color={iconColor} />
          ) : null}
          <RNText numberOfLines={1} className={`font-sans-bold ${sizeText} ${text} ${textClassName}`}>
            {label}
          </RNText>
          {Right ? <Right size={iconSize} color={iconColor} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** A square icon button (the top bar's cart and bell), with an optional count badge. */
export function IconButton({ icon: L, label, onPress, badge, color = colors.fgMuted, className = "" }: { icon: LucideIcon; label: string; onPress?: () => void; badge?: number; color?: string; className?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} className={`size-10 items-center justify-center rounded-xl active:bg-soft ${className}`}>
      <L size={20} color={color} />
      {badge ? (
        <View className="absolute right-1 top-1 h-4 min-w-4 items-center justify-center rounded-full border-2 border-surface bg-brand px-1">
          <RNText className="font-sans-extrabold text-[10px] leading-3 text-on-brand">{badge > 9 ? "9+" : badge}</RNText>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A surface card: rounded-xl, a line ring, as the learner pages' panels. */
export function Card({ children, className = "", onPress }: { children: ReactNode; className?: string; onPress?: () => void }) {
  const cls = `gap-2 rounded-xl bg-surface p-5 ${className}`;
  if (onPress) {
    return (
      <PressableScale accessibilityRole="button" onPress={onPress} className={cls}>
        {children}
      </PressableScale>
    );
  }
  return <View className={cls}>{children}</View>;
}

export function Badge({ label, tone = "brand" }: { label: string; tone?: "brand" | "ok" | "warn" | "bad" | "pop" | "ai" | "neutral" }) {
  const box = { brand: "bg-brand-subtle", ok: "bg-ok-subtle", warn: "bg-warn-subtle", bad: "bg-bad-subtle", pop: "bg-pop-subtle", ai: "bg-ai-subtle", neutral: "bg-soft" }[tone];
  const text = { brand: "text-brand", ok: "text-ok-strong", warn: "text-warn-strong", bad: "text-bad-strong", pop: "text-on-pop", ai: "text-ai", neutral: "text-fg-muted" }[tone];
  return (
    <View className={`self-start rounded-full px-2.5 py-0.5 ${box}`}>
      <RNText className={`font-sans-bold text-xs ${text}`}>{label}</RNText>
    </View>
  );
}

/** value from 0 to 1. */
export function ProgressBar({ value, className = "", tone = "brand" }: { value: number; className?: string; tone?: "brand" | "pop" | "ok" }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const fill = { brand: "bg-brand", pop: "bg-pop", ok: "bg-ok" }[tone];
  return (
    <View className={`h-2 overflow-hidden rounded-full bg-soft ${className}`}>
      <View className={`h-full rounded-full ${fill}`} style={{ width: `${pct}%` }} />
    </View>
  );
}

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  const pulse = usePulse();
  return (
    <Animated.View style={pulse}>
      <View className={`rounded-md bg-soft ${className}`} />
    </Animated.View>
  );
}

/** A column of grey blocks while a list loads. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View className="gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="gap-2 rounded-xl bg-surface p-5">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </View>
      ))}
    </View>
  );
}

/** The learner StateCard: an icon in a soft disc, a bold line, a muted line and an action. */
export function EmptyState({ icon = "file-tray-outline", lucide, title, body, action }: { icon?: IconName; lucide?: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <View className="items-center gap-2 rounded-xl bg-surface px-6 py-10">
      <View className="mb-1 size-14 items-center justify-center rounded-full bg-brand-subtle">
        <Icon icon={lucide} name={icon} size={26} color={colors.brand} />
      </View>
      <RNText className="text-center font-sans-extrabold text-lg text-fg">{title}</RNText>
      {body ? <RNText className="text-center font-sans text-sm text-fg-muted">{body}</RNText> : null}
      {action}
    </View>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  const { t } = useTranslation("mApp");
  return (
    <EmptyState
      icon="cloud-offline-outline"
      title={t("error.title")}
      body={message ?? t("error.body")}
      action={onRetry ? <Button variant="secondary" label={t("error.retry")} onPress={onRetry} className="mt-2" /> : undefined}
    />
  );
}

export function Loading() {
  return (
    <View className="flex-1 items-center justify-center bg-canvas">
      <MorphLoader color={colors.brand} />
    </View>
  );
}

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /**
   * Resizable by dragging the handle: "half" (55% of the window) and/or "full". It opens at the lowest detent and a
   * drag down closes it. The children then get the remaining height (give long content its own scroll view).
   * Android docks to the bottom edge; iOS floats with concentric corners. Without it, the sheet sizes to its content.
   */
  detents?: Detent[];
};

/** A bottom sheet (cinx-web learn/BottomSheet): rounded top, a grab handle, tap the scrim to dismiss. */
export function Sheet({ detents, ...props }: SheetProps) {
  return detents?.length ? <DetentSheet detents={detents} {...props} /> : <PlainSheet {...props} />;
}

function PlainSheet({ open, onClose, title, children }: Omit<SheetProps, "detents">) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Close" className="flex-1 bg-scrim" onPress={onClose} />
      <View className="max-h-[88%] rounded-t-xl bg-surface" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="items-center pt-2">
          <View className="h-1.5 w-10 rounded-full bg-line-strong" />
        </View>
        {title ? (
          <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
            <RNText className="font-sans-extrabold text-lg text-fg">{title}</RNText>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={onClose}>
              <Icon name="close" size={22} color={colors.fgMuted} />
            </Pressable>
          </View>
        ) : null}
        {children}
      </View>
    </Modal>
  );
}

/**
 * The divider between rows of a grouped list: a hairline from where the row's text starts (`inset`) to where its
 * content ends (`end`, the row's right padding), touching neither edge. 1rem is 14dp here.
 */
export function Hairline({ inset = 0, end = 14 }: { inset?: number; end?: number }) {
  return <View style={{ marginLeft: inset, marginRight: end, height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

/**
 * An inset grouped list (the iOS settings list): one rounded surface per group on the canvas, no outline, hairlines
 * that start where the text starts. The title sits above in small caps, the footer below in muted text.
 */
export function ListGroup({ title, footer, inset = 52.5, end = 14, plain, children }: { title?: string; footer?: string; inset?: number; end?: number; plain?: boolean; children: ReactNode }) {
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View>
      {title ? <RNText className="mb-1.5 px-4 font-sans-semibold text-xs uppercase tracking-wider text-fg-subtle">{title}</RNText> : null}
      {/* plain: rows straight on a white sheet, where a second surface would not show */}
      <View className={plain ? "" : "overflow-hidden rounded-xl bg-surface"}>
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 ? <Hairline inset={inset} end={end} /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? <RNText className="mt-1.5 px-4 font-sans text-xs leading-4 text-fg-subtle">{footer}</RNText> : null}
    </View>
  );
}

/** A row of a ListGroup: an icon tile, the label, a detail or badge, and a chevron when it leads somewhere. */
export function ListItem({ icon, label, detail, badge, trailing, onPress, danger, chevron = Boolean(onPress) }: {
  icon?: LucideIcon;
  label: string;
  detail?: string;
  badge?: number;
  trailing?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  chevron?: boolean;
}) {
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} onPress={onPress} disabled={!onPress} className="min-h-12 flex-row items-center gap-3 px-4 py-2 active:bg-soft">
      {icon ? (
        <View className={`size-8 items-center justify-center rounded-lg ${danger ? "bg-bad-subtle" : "bg-soft"}`}>
          <Icon icon={icon} size={17} color={danger ? colors.bad : colors.fgMuted} />
        </View>
      ) : null}
      <RNText numberOfLines={1} className={`flex-1 font-sans-semibold text-base ${danger ? "text-bad" : "text-fg"}`}>{label}</RNText>
      {detail ? <RNText numberOfLines={1} className="max-w-[45%] font-sans text-sm text-fg-subtle">{detail}</RNText> : null}
      {badge ? (
        <View className="min-w-6 items-center rounded-full bg-brand px-1.5 py-0.5">
          <RNText className="font-sans-bold text-xs text-on-brand">{badge > 99 ? "99+" : badge}</RNText>
        </View>
      ) : null}
      {trailing}
      {chevron ? <ChevronRight size={18} color={colors.fgSubtle} /> : null}
    </Pressable>
  );
}

/** A section heading with an optional action on the right ("Mở lịch tuần →"). */
export function SectionTitle({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between">
      <RNText className="font-sans-extrabold text-xl tracking-tight text-fg">{children}</RNText>
      {action}
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name?: string; size?: number }) {
  const initials = (name ?? "?").split(/\s+/).filter(Boolean).slice(-2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <View className="items-center justify-center rounded-full border-2 border-surface bg-brand-subtle" style={{ width: size, height: size }}>
      <RNText className="font-sans-extrabold text-brand" style={{ fontSize: size * 0.36 }}>
        {initials || "?"}
      </RNText>
    </View>
  );
}
