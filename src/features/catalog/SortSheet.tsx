import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { colors, ListGroup, Sheet } from "@/shared/ui";
import { SORT_KEYS, SORT_LABEL, type CatalogSort } from "./catalog-model";

/** The sort options in a sheet; picking one applies it and closes. */
export function SortSheet({
  open,
  onClose,
  value,
  relevance,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  value: CatalogSort;
  relevance: boolean;
  onPick: (sort: CatalogSort) => void;
}) {
  const { t } = useTranslation("catalog");
  const options: CatalogSort[] = relevance
    ? ["relevance", ...SORT_KEYS]
    : [...SORT_KEYS];
  return (
    <Sheet open={open} onClose={onClose} title={t("sort.label")}>
      <View className="px-5 pb-2">
        <ListGroup plain inset={0} end={0}>
          {options.map((sort) => (
            <Pressable
              key={sort}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === sort }}
              onPress={() => {
                onPick(sort);
                onClose();
              }}
              className="min-h-12 flex-row items-center justify-between"
            >
              <RNText
                className={`font-sans text-base ${value === sort ? "font-sans-bold text-fg" : "font-sans text-fg-muted"}`}
              >
                {t(SORT_LABEL[sort])}
              </RNText>
              {value === sort ? <Check size={18} color={colors.brand} /> : null}
            </Pressable>
          ))}
        </ListGroup>
      </View>
    </Sheet>
  );
}
