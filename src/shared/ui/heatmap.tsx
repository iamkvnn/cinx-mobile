import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text as RNText, View, type ScrollViewInstance } from "react-native";
import { useTranslation } from "react-i18next";
import { colors } from "./theme";

export type HeatmapDay = { date: string; seconds: number };

const CELL = 15;
const GAP = 3;
const STEP = CELL + GAP;
const MONTH_ROW = 18;
const BUBBLE_ROW = 30;
// brand (#4338ca) at rising strength; level 0 is an empty day
const LEVELS = [colors.soft, "rgba(67,56,202,0.24)", "rgba(67,56,202,0.48)", "rgba(67,56,202,0.74)", colors.brand];
const MINUTES_PER_LEVEL = [1, 10, 25, 45];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function parse(date: string | Date) {
  if (date instanceof Date) return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function levelOf(seconds: number) {
  const minutes = seconds / 60;
  if (seconds <= 0) return 0;
  let level = 1;
  for (let i = 1; i < MINUTES_PER_LEVEL.length; i++) if (minutes >= MINUTES_PER_LEVEL[i]) level = i + 1;
  return level;
}

function format(date: Date, language: string, options: Intl.DateTimeFormatOptions, fallback: string) {
  try {
    return date.toLocaleDateString(language, options);
  } catch {
    return fallback;
  }
}

/**
 * Study time as a grid of days, Monday first, one column per week and the latest week on the right (GitHub's
 * contribution graph). Scrolls sideways from the latest week; tapping a day shows its minutes in a small bubble.
 */
export function Heatmap({ days, weeks = 18, end }: { days: HeatmapDay[]; weeks?: number; end?: string | Date }) {
  const { t, i18n } = useTranslation();
  const scroll = useRef<ScrollViewInstance>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [bubbleW, setBubbleW] = useState(0);

  const grid = useMemo(() => {
    const last = end ? parse(end) : parse(new Date());
    const monday = new Date(last);
    monday.setDate(last.getDate() - ((last.getDay() + 6) % 7));
    const first = new Date(monday);
    first.setDate(monday.getDate() - (weeks - 1) * 7);
    const seconds = new Map(days.map((d) => [d.date, d.seconds]));
    const columns = Array.from({ length: weeks }, (_, c) => {
      const start = new Date(first);
      start.setDate(first.getDate() + c * 7);
      return Array.from({ length: 7 }, (_, r) => {
        const date = new Date(start);
        date.setDate(start.getDate() + r);
        const key = iso(date);
        return { key, date, seconds: seconds.get(key) ?? 0, future: date.getTime() > last.getTime() };
      });
    });
    return columns;
  }, [days, weeks, end]);

  const months = useMemo(() => {
    const labels: { column: number; text: string }[] = [];
    let lastMonth = -1;
    let lastColumn = -3;
    grid.forEach((column, c) => {
      const month = column[0].date.getMonth();
      if (month !== lastMonth && c - lastColumn >= 3) {
        labels.push({ column: c, text: format(column[0].date, i18n.language, { month: "short" }, `${month + 1}`) });
        lastColumn = c;
      }
      lastMonth = month;
    });
    return labels;
  }, [grid, i18n.language]);

  useEffect(() => {
    if (!selected) return;
    const id = setTimeout(() => setSelected(null), 3500);
    return () => clearTimeout(id);
  }, [selected]);

  const textFor = (key: string, date: Date, seconds: number) => {
    const label = format(date, i18n.language, { day: "numeric", month: "short" }, key);
    return seconds > 0 ? t("ux.heatmap.day", { date: label, minutes: Math.max(1, Math.round(seconds / 60)) }) : t("ux.heatmap.none", { date: label });
  };

  const width = weeks * STEP - GAP;
  const pick = grid.flat().find((c) => c.key === selected);
  const pickColumn = pick ? grid.findIndex((col) => col.some((c) => c.key === pick.key)) : -1;
  const bubbleLeft = pick ? Math.max(0, Math.min(width - bubbleW, pickColumn * STEP + CELL / 2 - bubbleW / 2)) : 0;

  return (
    <View className="gap-2">
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        <View style={{ width }}>
          <View style={{ height: BUBBLE_ROW }}>
            {pick ? (
              <View
                pointerEvents="none"
                onLayout={(e) => setBubbleW(e.nativeEvent.layout.width)}
                className="absolute bottom-1 rounded-md bg-ink px-2.5 py-1"
                style={{ left: bubbleLeft, opacity: bubbleW > 0 ? 1 : 0 }}
              >
                <RNText numberOfLines={1} className="font-sans-semibold text-xs text-on-brand">
                  {textFor(pick.key, pick.date, pick.seconds)}
                </RNText>
              </View>
            ) : null}
          </View>
          <View style={{ height: MONTH_ROW }}>
            {months.map((m) => (
              <RNText key={m.column} className="absolute font-sans-semibold text-xs text-fg-subtle" style={{ left: m.column * STEP, top: 0 }}>
                {m.text}
              </RNText>
            ))}
          </View>
          <View className="flex-row" style={{ gap: GAP }}>
            {grid.map((column, c) => (
              <View key={c} style={{ gap: GAP }}>
                {column.map((cell) =>
                  cell.future ? (
                    <View key={cell.key} style={{ width: CELL, height: CELL }} />
                  ) : (
                    <Pressable
                      key={cell.key}
                      accessibilityRole="button"
                      accessibilityLabel={textFor(cell.key, cell.date, cell.seconds)}
                      onPress={() => setSelected((s) => (s === cell.key ? null : cell.key))}
                      style={{
                        width: CELL,
                        height: CELL,
                        borderRadius: 4,
                        backgroundColor: LEVELS[levelOf(cell.seconds)],
                        borderWidth: selected === cell.key ? 2 : 0,
                        borderColor: colors.ink,
                      }}
                    />
                  ),
                )}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
      <View className="flex-row items-center justify-end gap-1.5">
        <RNText className="font-sans text-xs text-fg-subtle">{t("ux.heatmap.less")}</RNText>
        {LEVELS.map((c, i) => (
          <View key={i} style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c }} />
        ))}
        <RNText className="font-sans text-xs text-fg-subtle">{t("ux.heatmap.more")}</RNText>
      </View>
    </View>
  );
}
