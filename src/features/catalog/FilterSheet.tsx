import { Star } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Switch, Text as RNText, View } from "react-native";
import { formatNumber } from "@/features/cart/format";
import type { CategoryResponse } from "@/shared/types";
import { Button, Sheet, colors } from "@/shared/ui";
import { DURATION_PRESETS, PRICE_PRESETS, hasAnyFilter, type CatalogFilters } from "./catalog-model";

/** One group: a plain title, its own "Bỏ chọn" while set, then its control; thin rules between groups (CatalogFiltersRich). */
function Group({ title, onReset, first, children }: { title: string; onReset?: () => void; first?: boolean; children: ReactNode }) {
  const { t } = useTranslation("catalog");
  return (
    <View className={`py-5 ${first ? "" : "border-t border-line"}`}>
      <View className="mb-3 flex-row items-baseline justify-between">
        <RNText className="font-sans-extrabold text-sm text-fg">{title}</RNText>
        {onReset ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={onReset}>
            <RNText className="font-sans-bold text-xs text-fg-subtle underline">{t("filters.reset")}</RNText>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A radio row: the mark, the label, a quiet count. */
function Row({ on, onPress, count, children }: { on: boolean; onPress: () => void; count?: number; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} className="min-h-9 flex-row items-center gap-2.5">
      <View className={`size-4 items-center justify-center rounded-full border ${on ? "border-brand" : "border-line-strong"}`}>{on ? <View className="size-2 rounded-full bg-brand" /> : null}</View>
      <View className="flex-1 flex-row">{children}</View>
      {count !== undefined ? <RNText className="font-sans text-xs text-fg-subtle">{formatNumber(count)}</RNText> : null}
    </Pressable>
  );
}

/** A chip of a set where one or none is on. */
function Pick({ on, onPress, children }: { on: boolean; onPress: () => void; children: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} className={`min-h-8 justify-center rounded-md border px-3 ${on ? "border-fg bg-fg" : "border-line"}`}>
      <RNText className={`font-sans-semibold text-sm ${on ? "text-surface" : "text-fg-muted"}`}>{children}</RNText>
    </Pressable>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <RNText className="flex-1 font-sans-semibold text-sm text-fg">{label}</RNText>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.lineStrong }} thumbColor={colors.white} accessibilityLabel={label} />
    </View>
  );
}

interface FilterSheetProps {
  open: boolean;
  onClose: () => void;
  filters: CatalogFilters;
  categories: CategoryResponse[];
  totalCount?: number;
  total?: number;
  onChange: (patch: Partial<CatalogFilters>) => void;
  onClearAll: () => void;
}

/** The catalog filters in a sheet (CoursesFilterSheet). Each choice applies at once; the footer closes it with the count. */
export function FilterSheet({ open, onClose, filters, categories, totalCount, total, onChange, onClearAll }: FilterSheetProps) {
  const { t } = useTranslation("catalog");
  const priceId = PRICE_PRESETS.find((p) => p.from === filters.priceFrom && p.to === filters.priceTo)?.id;
  const priceSet = filters.priceFrom !== undefined || filters.priceTo !== undefined;

  return (
    <Sheet open={open} onClose={onClose} title={t("filters.open")}>
      <ScrollView contentContainerClassName="px-5 pb-2">
        <Group first title={t("filters.topic")} onReset={filters.categoryId ? () => onChange({ categoryId: undefined }) : undefined}>
          <View accessibilityRole="radiogroup">
            <Row on={!filters.categoryId} onPress={() => onChange({ categoryId: undefined })} count={totalCount}>
              <RNText className={`font-sans text-sm ${!filters.categoryId ? "font-sans-bold text-fg" : "font-sans text-fg-muted"}`}>{t("filters.all")}</RNText>
            </Row>
            {categories
              .filter((c) => c.id && c.name)
              .map((c) => (
                <Row key={c.id} on={filters.categoryId === c.id} onPress={() => onChange({ categoryId: c.id })} count={c.courseCount}>
                  <RNText numberOfLines={1} className={`font-sans flex-1 text-sm ${filters.categoryId === c.id ? "font-sans-bold text-fg" : "font-sans text-fg-muted"}`}>
                    {c.name}
                  </RNText>
                </Row>
              ))}
          </View>
        </Group>

        <Group title={t("filters.price")} onReset={priceSet ? () => onChange({ priceFrom: undefined, priceTo: undefined }) : undefined}>
          <View className="flex-row flex-wrap gap-2">
            {PRICE_PRESETS.map((p) => (
              <Pick key={p.id} on={priceId === p.id} onPress={() => onChange(priceId === p.id ? { priceFrom: undefined, priceTo: undefined } : { priceFrom: p.from, priceTo: p.to })}>
                {t(p.labelKey)}
              </Pick>
            ))}
          </View>
        </Group>

        <Group title={t("filters.duration")} onReset={filters.duration ? () => onChange({ duration: undefined }) : undefined}>
          <View className="flex-row flex-wrap gap-2">
            {DURATION_PRESETS.map((d) => (
              <Pick key={d.id} on={filters.duration === d.id} onPress={() => onChange({ duration: filters.duration === d.id ? undefined : d.id })}>
                {t(d.labelKey)}
              </Pick>
            ))}
          </View>
        </Group>

        <Group title={t("filters.rating")} onReset={filters.rating ? () => onChange({ rating: undefined }) : undefined}>
          <View accessibilityRole="radiogroup">
            {[4, 3].map((n) => (
              <Row key={n} on={filters.rating === n} onPress={() => onChange({ rating: filters.rating === n ? undefined : n })}>
                <View className="flex-row items-center gap-1.5">
                  <View className="flex-row">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} size={14} color={i < n ? colors.star : colors.lineStrong} fill={i < n ? colors.star : "none"} />
                    ))}
                  </View>
                  <RNText className={`font-sans text-sm ${filters.rating === n ? "font-sans-bold text-fg" : "font-sans text-fg-muted"}`}>{t(n === 4 ? "filters.rating4" : "filters.rating3")}</RNText>
                </View>
              </Row>
            ))}
          </View>
        </Group>

        <Group title={t("filters.more")}>
          <View className="gap-3.5">
            <Toggle label={t("filters.certificate")} value={filters.cert} onChange={(cert) => onChange({ cert })} />
            <Toggle label={t("filters.onSale")} value={filters.sale} onChange={(sale) => onChange({ sale })} />
          </View>
        </Group>
      </ScrollView>
      <View className="flex-row items-center gap-3 border-t border-line px-5 pt-3">
        {hasAnyFilter(filters) ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={onClearAll}>
            <RNText className="font-sans-bold text-sm text-fg-muted underline">{t("filters.clearAll")}</RNText>
          </Pressable>
        ) : null}
        <Button
          variant="tactile"
          className="ml-auto"
          label={total !== undefined ? t("filters.showResults", { n: formatNumber(total) }) : t("filters.showResultsNoCount")}
          onPress={onClose}
        />
      </View>
    </Sheet>
  );
}
