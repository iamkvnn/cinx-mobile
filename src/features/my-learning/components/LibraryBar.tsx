import { Check, ChevronDown, LayoutGrid, List, Search, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, TextInput, View } from "react-native";
import { colors, ListGroup, ListItem, Segmented, Sheet } from "@/shared/ui";
import type { CourseState, LibrarySort } from "../data";

export type LibraryFilter = "all" | CourseState;
const TABS: LibraryFilter[] = ["all", "doing", "new", "done"];
const SORTS: LibrarySort[] = ["recent", "granted", "title"];

/** The library's controls: status segments, title search, then the result count with the sort and the cards or list toggle. */
export function LibraryBar({
  tab,
  onTab,
  total,
  query,
  onQuery,
  sort,
  onSort,
  view,
  onView,
}: {
  tab: LibraryFilter;
  onTab: (tab: LibraryFilter) => void;
  total: number;
  query: string;
  onQuery: (query: string) => void;
  sort: LibrarySort;
  onSort: (sort: LibrarySort) => void;
  view: "grid" | "list";
  onView: (view: "grid" | "list") => void;
}) {
  const { t } = useTranslation(["myLearning", "mLearn"]);
  const [picking, setPicking] = useState(false);
  return (
    <View className="gap-3">
      <Segmented value={tab} onChange={onTab} options={TABS.map((key) => ({ value: key, label: t(`mLearn:library.short.${key}`) }))} accessibilityLabel={t("mLearn:library.filterLabel")} />
      <View className="h-11 flex-row items-center gap-2 rounded-lg border border-line bg-surface px-3.5">
        <Search size={17} color={colors.fgSubtle} />
        <TextInput
          value={query}
          onChangeText={onQuery}
          placeholder={t("myLearning:library.search")}
          accessibilityLabel={t("myLearning:library.search")}
          placeholderTextColor={colors.fgSubtle}
          returnKeyType="search"
          autoCorrect={false}
          className="min-w-0 flex-1 p-0 font-sans-semibold text-sm text-fg"
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t("myLearning:library.clear")} onPress={() => onQuery("")} className="size-6 items-center justify-center rounded-lg bg-soft">
            <X size={13} color={colors.fgMuted} />
          </Pressable>
        ) : null}
      </View>
      <View className="flex-row items-center justify-between gap-2 pl-4">
        <RNText numberOfLines={1} className="min-w-0 shrink font-sans-semibold text-xs uppercase tracking-wider text-fg-subtle">
          {t("mLearn:library.count", { label: t(`mLearn:library.short.${tab}`), n: total })}
        </RNText>
        <View className="flex-row items-center gap-1.5">
          <Pressable accessibilityRole="button" accessibilityLabel={t("myLearning:library.sortLabel")} onPress={() => setPicking(true)} className="h-8 flex-row items-center gap-1 rounded-md px-2 active:bg-soft">
            <RNText className="font-sans-bold text-sm text-fg">{t(`myLearning:library.sort.${sort}`)}</RNText>
            <ChevronDown size={15} color={colors.fg} />
          </Pressable>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("myLearning:library.view")} className="flex-row gap-0.5 rounded-md bg-soft p-0.5">
            {(["grid", "list"] as const).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: view === key }}
                accessibilityLabel={key === "grid" ? t("myLearning:library.grid") : t("myLearning:library.list")}
                onPress={() => onView(key)}
                className="size-8 items-center justify-center rounded-sm"
                style={{ backgroundColor: view === key ? colors.surface : "transparent" }}
              >
                {key === "grid" ? <LayoutGrid size={16} color={view === key ? colors.fg : colors.fgMuted} /> : <List size={16} color={view === key ? colors.fg : colors.fgMuted} />}
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <Sheet open={picking} onClose={() => setPicking(false)} title={t("myLearning:library.sortLabel")}>
        <View className="px-4 pb-2">
          <ListGroup plain inset={14}>
            {SORTS.map((key) => (
              <ListItem
                key={key}
                label={t(`myLearning:library.sort.${key}`)}
                chevron={false}
                trailing={sort === key ? <Check size={18} color={colors.brand} /> : undefined}
                onPress={() => {
                  onSort(key);
                  setPicking(false);
                }}
              />
            ))}
          </ListGroup>
        </View>
      </Sheet>
    </View>
  );
}
