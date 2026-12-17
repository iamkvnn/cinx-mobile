import { useRouter } from "expo-router";
import { Award, Compass, Flame, Route, Search } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text as RNText, View } from "react-native";
import { Button, colors, Text } from "@/shared/ui";
import { Band } from "./Band";

/** No enrolment yet: one dark invitation band greeting the learner, with two ways in and three steps. */
export function EmptyLibrary({ name }: { name: string }) {
  const { t } = useTranslation("myLearning");
  const router = useRouter();
  const steps = t("empty.steps", { returnObjects: true }) as { title: string; text: string }[];
  const icons = [Search, Flame, Award];
  return (
    <Band>
      <View className="gap-3 p-6">
        <RNText className="font-sans-extrabold text-xs tracking-wide text-pop">{t("empty.eyebrow")}</RNText>
        <Text className="font-sans-extrabold text-2xl leading-tight text-white">{name ? t("empty.hello", { name }) : t("empty.helloNoName")}</Text>
        <Text className="font-sans-extrabold text-[28px] leading-9 tracking-tight text-white">{t("empty.title")}</Text>
        <Text className="font-sans-semibold text-[14.5px] leading-relaxed text-white/80">{t("empty.text")}</Text>
        <View className="mt-2 flex-row flex-wrap gap-2.5">
          <Button variant="pop" size="lg" icon={Compass} label={t("empty.explore")} onPress={() => router.push("/courses")} />
          <Pressable accessibilityRole="button" onPress={() => router.push("/paths")} className="h-13 flex-row items-center gap-2 rounded-md border-[1.5px] border-white/30 px-[18px]">
            <Route size={17} color={colors.white} />
            <RNText className="font-sans-extrabold text-[14.5px] text-white">{t("empty.paths")}</RNText>
          </Pressable>
        </View>
        <View className="mt-3 gap-3">
          {steps.map((step, i) => {
            const I = icons[i] ?? Award;
            return (
              <View key={step.title} className="flex-row items-center gap-3.5 rounded-[18px] border border-white/10 bg-white/[.08] px-4 py-3.5">
                <View className="size-11 items-center justify-center rounded-[14px] bg-white/[.12]">
                  <I size={20} color={colors.pop} />
                </View>
                <View className="min-w-0 flex-1">
                  <RNText className="font-sans-extrabold text-[14.5px] text-white">{step.title}</RNText>
                  <RNText className="font-sans-semibold text-[12.5px] leading-snug text-white/70">{step.text}</RNText>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Band>
  );
}
