import { useQuery } from "@tanstack/react-query";
import { Footprints, Mic, Tent, Users, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ImageBackground, ScrollView, View } from "react-native";

import { currentProfileQuery } from "@/features/auth";
import { TopBar } from "@/features/shell/TopBar";
import { Appear, Button, Screen, Text, colors, useTabBarInset } from "@/shared/ui";

const NIGHT = require("../../../assets/images/home/still-night-phone.webp");

const POINTS: { icon: LucideIcon; key: string }[] = [
  { icon: Footprints, key: "explore" },
  { icon: Users, key: "friends" },
  { icon: Mic, key: "voice" },
];

/**
 * What the Campus tab shows before the heavy 3D page loads, after the web lobby: a greeting, the dark hero card with
 * the way in, and a floating bar with the enter button, which is what starts the load.
 */
export function CampusIntro({ onEnter, busy }: { onEnter: () => void; busy: boolean }) {
  const { t } = useTranslation("mCampus");
  const { t: tc } = useTranslation("campus");
  const name = useQuery(currentProfileQuery).data?.name;
  const first = name?.trim().split(/\s+/).pop();
  const tabInset = useTabBarInset();
  return (
    <Screen top={<TopBar />} scroll={false}>
      <ScrollView contentContainerClassName="gap-4 px-4 pt-4" contentContainerStyle={{ paddingBottom: 24 + tabInset }}>
        <View className="flex-row items-center gap-2.5">
          <View className="size-9 items-center justify-center rounded-xl bg-pop">
            <Tent size={20} color={colors.onPop} />
          </View>
          <Text className="font-sans-extrabold text-lg">{tc("title")}</Text>
        </View>
        <View className="gap-1">
          <Text className="font-sans-extrabold text-3xl leading-9 tracking-tight">{first ? tc("lobby.greeting", { name: first }) : t("intro.title")}</Text>
          <Text className="font-sans-semibold text-sm text-fg-muted">{t("intro.body")}</Text>
        </View>

        <ImageBackground source={NIGHT} resizeMode="cover" className="overflow-hidden rounded-xl bg-ink">
          <View className="gap-3 bg-ink/75 p-5">
            <View className="self-start rounded-full bg-white/10 px-3 py-1">
              <Text className="font-sans-bold text-xs text-white">{t("intro.title")}</Text>
            </View>
            {POINTS.map(({ icon: L, key }, i) => (
              <Appear key={key} index={i + 1} className="flex-row items-center gap-3">
                <View className="size-11 items-center justify-center rounded-xl bg-white/10">
                  <L size={22} color={colors.pop} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="font-sans-extrabold text-[15px] text-white">{t(`intro.points.${key}.title`)}</Text>
                  <Text className="font-sans-semibold text-xs leading-4 text-white/65">{t(`intro.points.${key}.body`)}</Text>
                </View>
              </Appear>
            ))}
            <Button variant="pop" size="lg" icon={Tent} label={tc("lobby.enterPlaza")} loading={busy} onPress={onEnter} className="mt-3" />
          </View>
        </ImageBackground>
        <Text className="text-center font-sans-semibold text-xs text-fg-subtle">{t("intro.data")}</Text>
      </ScrollView>
    </Screen>
  );
}
