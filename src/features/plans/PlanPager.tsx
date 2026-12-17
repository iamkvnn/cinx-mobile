import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import type { PublishedPlan } from "@/shared/types";
import { colors, haptic } from "@/shared/ui";
import { PlanCard } from "./PlanCard";
import type { Cycle, PlanTier } from "./plans-model";

const SIDE = 16;
const GAP = 12;
const PEEK = 28;

interface PlanPagerProps {
  plans: PublishedPlan[];
  tiers: Record<string, PlanTier>;
  cycle: Cycle;
  heldCode?: string;
  /** The page the pager opens on. */
  initial: number;
  index: number;
  onIndex: (index: number) => void;
}

/** The plan cards as horizontal pages that snap one by one, the next card peeking in; page dots below. */
export function PlanPager({ plans, tiers, cycle, heldCode, initial, index, onIndex }: PlanPagerProps) {
  const { t } = useTranslation("mEngage");
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<PublishedPlan>>(null);
  const placed = useRef(false);
  const cardW = width - SIDE * 2 - PEEK;
  const step = cardW + GAP;

  const goTo = (i: number, animated = true) => listRef.current?.scrollToOffset({ offset: i * step, animated });

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.max(0, Math.min(plans.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (next === index) return;
    haptic.select();
    onIndex(next);
  }

  return (
    <View className="gap-3">
      <FlatList
        ref={listRef}
        data={plans}
        horizontal
        keyExtractor={(plan) => plan.code}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        contentContainerStyle={{ paddingHorizontal: SIDE, gap: GAP }}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={() => {
          // open on the starting page once, without sliding there
          if (placed.current) return;
          placed.current = true;
          if (initial > 0) goTo(initial, false);
        }}
        renderItem={({ item, index: i }) => (
          <PlanCard
            plan={item}
            prev={plans[i - 1]}
            cycle={cycle}
            tier={tiers[item.code]}
            held={item.code === heldCode}
            width={cardW}
            onPress={() => i !== index && goTo(i)}
          />
        )}
      />
      <View accessibilityLabel={t("plans.pages", { n: index + 1, total: plans.length })} className="flex-row items-center justify-center gap-1.5">
        {plans.map((plan, i) => (
          <View key={plan.code} className="h-1.5 rounded-full" style={{ width: i === index ? 18 : 6, backgroundColor: i === index ? colors.brand : colors.lineStrong }} />
        ))}
      </View>
    </View>
  );
}
