import { ArrowRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ScrollView, Text as RNText, View } from "react-native";
import type { FeaturedPath } from "@/shared/types/featured";
import { PressableScale, Skeleton, colors } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import { InkCard } from "./ink";

const CARD_W = 236;

/**
 * The featured career paths (cinx-web FeaturedPathHero, as a phone rail): one dark card per path with its role, its length
 * and the first courses' pictures. A tap opens the path.
 */
export function FeaturedHero({ paths, onOpenPath }: { paths: FeaturedPath[]; onOpenPath: (pathId: string) => void }) {
  const { t } = useTranslation("mShop");
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 14 }} decelerationRate="fast" snapToInterval={CARD_W + 12} snapToAlignment="start">
      {paths.map((p) => {
        const pictures = p.courses.filter((c) => c.thumbnailUrl).slice(0, 3);
        return (
          <PressableScale key={p.id} accessibilityRole="button" accessibilityLabel={p.name} onPress={() => onOpenPath(p.id)} className="overflow-hidden rounded-2xl" style={{ width: CARD_W }}>
            <InkCard className="min-h-[148px] justify-between p-4">
              <View className="gap-1">
                <RNText numberOfLines={2} className="font-sans-extrabold text-xl leading-6 tracking-tight text-white">
                  {p.roleTitle}
                </RNText>
                <RNText numberOfLines={1} className="font-sans-semibold text-xs text-white/70">
                  {p.name}
                </RNText>
              </View>
              <View className="mt-4 flex-row items-center gap-2">
                <View className="flex-row">
                  {pictures.map((c, i) => (
                    <Image key={c.id} source={{ uri: c.thumbnailUrl! }} contentFit="cover" className="size-8 rounded-full border-2 border-ink" style={{ marginLeft: i === 0 ? 0 : -10 }} />
                  ))}
                </View>
                <RNText numberOfLines={1} className="min-w-0 flex-1 font-sans-semibold text-xs text-white/80">
                  {t("explore.pathMeta", { n: p.courses.length, months: p.estimatedMonths })}
                </RNText>
                <View className="size-8 items-center justify-center rounded-full bg-pop">
                  <ArrowRight size={16} color={colors.onPop} />
                </View>
              </View>
            </InkCard>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** The rail's shape while the paths load. */
export function FeaturedHeroSkeleton() {
  return (
    <View className="flex-row gap-3 px-4">
      {[0, 1].map((i) => (
        <Skeleton key={i} className="h-[148px] w-[236px] rounded-2xl" />
      ))}
    </View>
  );
}
