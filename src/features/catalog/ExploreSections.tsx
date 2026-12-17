import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Briefcase,
  ChevronRight,
  Code,
  Database,
  Languages,
  Lightbulb,
  Megaphone,
  Music,
  Palette,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text as RNText, View } from "react-native";
import type { CategoryResponse, CourseResponse } from "@/shared/types";
import { colors, Icon, Skeleton } from "@/shared/ui";
import { loadCatalogPage, type CatalogFilters } from "./catalog-model";
import { CourseCard } from "./CourseCard";

const RAIL_SIZE = 8;
const CARD_W = 232;
const GAP = 12;

// first match wins; the name is lowercased and stripped of accents
const ICONS: [RegExp, LucideIcon][] = [
  [/di dong|mobile/, Smartphone],
  [/du lieu|data|tri tue|\bai\b/, Database],
  [/lap trinh|cong nghe|phan mem|web/, Code],
  [/thiet ke|design|do hoa/, Palette],
  [/marketing|quang cao/, Megaphone],
  [/kinh doanh|quan tri|khoi nghiep/, Briefcase],
  [/tai chinh|ke toan|dau tu/, Wallet],
  [/ngoai ngu|tieng|ielts|toeic/, Languages],
  [/ky nang|phat trien/, Lightbulb],
  [/am nhac|nhac/, Music],
];

/** The icon a topic wears; a topic the table does not know gets a book. */
export function categoryIcon(name?: string): LucideIcon {
  const flat = (name ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();
  return ICONS.find(([re]) => re.test(flat))?.[1] ?? BookOpen;
}

const TONES = [
  { box: "bg-brand-subtle", color: colors.brand },
  { box: "bg-ai-subtle", color: colors.ai },
  { box: "bg-ok-subtle", color: colors.okStrong },
  { box: "bg-warn-subtle", color: colors.warn },
  { box: "bg-pop-subtle", color: colors.onPop },
  { box: "bg-bad-subtle", color: colors.bad },
] as const;
export const toneOf = (index: number) => TONES[index % TONES.length];

/** A section heading with its "Xem tất cả" link. */
export function SectionHead({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  const { t } = useTranslation("mShop");
  return (
    <View className="flex-row items-center justify-between px-4 pb-3 pt-6">
      <RNText accessibilityRole="header" className="min-w-0 shrink font-sans-extrabold text-xl tracking-tight text-fg">
        {title}
      </RNText>
      {onSeeAll ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onSeeAll} className="flex-row items-center gap-0.5 pl-3">
          <RNText className="font-sans-bold text-sm text-brand">{t("explore.seeAll")}</RNText>
          <ChevronRight size={16} color={colors.brand} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** The topics as tiles in two rows that scroll sideways: an icon, the name. A tap opens the topic's courses. */
export function CategoryTiles({ categories, onPick }: { categories: CategoryResponse[]; onPick: (id: string) => void }) {
  const columns = Math.ceil(categories.length / 2);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14 }}>
      <View className="flex-row flex-wrap" style={{ gap: 10, width: columns * 158 + (columns - 1) * 10 }}>
        {categories.map((c, i) => {
          const tone = toneOf(i);
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={c.name}
              onPress={() => c.id && onPick(c.id)}
              className="min-h-[60px] w-[158px] flex-row items-center gap-2.5 rounded-xl bg-surface px-2.5 py-2 active:bg-soft"
            >
              <View className={`size-10 items-center justify-center rounded-lg ${tone.box}`}>
                <Icon icon={categoryIcon(c.name)} size={20} color={tone.color} />
              </View>
              <RNText numberOfLines={2} className="min-w-0 flex-1 font-sans-bold text-sm leading-[18px] text-fg">
                {c.name}
              </RNText>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** The tiles' shape while the topics load. */
export function CategoryTilesSkeleton() {
  return (
    <View className="flex-row flex-wrap px-4" style={{ gap: 10 }}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-[60px] w-[158px] rounded-xl" />
      ))}
    </View>
  );
}

function RailSkeleton() {
  return (
    <View className="flex-row px-4" style={{ gap: GAP }}>
      {[0, 1].map((i) => (
        <View key={i} style={{ width: CARD_W }} className="gap-2">
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-3 w-1/2" />
        </View>
      ))}
    </View>
  );
}

/**
 * One horizontal rail of course cards, asked from the catalogue's own call with a sort and/or a topic.
 * It draws nothing when the call fails or finds no course, so a thin catalogue never shows an empty shelf.
 */
export function CourseRail({ title, filters, owned, onSeeAll }: { title: string; filters: CatalogFilters; owned?: Set<string>; onSeeAll: () => void }) {
  const rail = useQuery({
    queryKey: ["courses", "rail", filters.sort, filters.categoryId ?? ""],
    queryFn: async ({ signal }): Promise<CourseResponse[]> => ((await loadCatalogPage(filters, 1, signal)).data ?? []).slice(0, RAIL_SIZE),
    staleTime: 5 * 60_000,
    retry: false,
  });
  if (rail.isError || (rail.data && rail.data.length === 0)) return null;
  return (
    <View>
      <SectionHead title={title} onSeeAll={onSeeAll} />
      {rail.data ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: GAP, paddingHorizontal: 14 }} decelerationRate="fast" snapToInterval={CARD_W + GAP} snapToAlignment="start">
          {rail.data.map((course) => (
            <View key={course.id} style={{ width: CARD_W }}>
              <CourseCard course={course} variant="stacked" owned={Boolean(course.id && owned?.has(course.id))} />
            </View>
          ))}
        </ScrollView>
      ) : (
        <RailSkeleton />
      )}
    </View>
  );
}
