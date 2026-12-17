import { useRouter } from "expo-router";
import { Compass, Moon, Play, Sun, Sunrise, Sunset, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text as RNText, View } from "react-native";
import { mmss, percentOf, type HeroPick } from "@/features/my-learning/data";
import { Tagged } from "@/features/my-learning/components/Tagged";
import { Button, colors, Text } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import type { HomeLight, useSky } from "../data";
import { Wash } from "./Wash";

const ICON: Record<string, LucideIcon> = { night: Moon, dawn: Sunrise, day: Sun, noon: Sun, golden: Sun, dusk: Sunset };

/* the landing's hill stills, phone size (cinx-web public/landing/hill) */
const STILL: Record<HomeLight, number> = {
  day: require("../../../../assets/images/landing/still-day-phone.webp"),
  dawn: require("../../../../assets/images/home/still-dawn-phone.webp"),
  golden: require("../../../../assets/images/home/still-golden-phone.webp"),
  dusk: require("../../../../assets/images/home/still-dusk-phone.webp"),
  night: require("../../../../assets/images/home/still-night-phone.webp"),
};

/**
 * The home's hero: the landing's hill in the light of the hour, the greeting, and the one lesson to resume
 * (cinx-web HillHero below lg; the leaves and the moving sky stay on the web).
 */
export function HillHero({ pick, name, sky, fresh = false }: { pick: HeroPick; name: string; sky: ReturnType<typeof useSky>; fresh?: boolean }) {
  const { t } = useTranslation("learnerHome");
  const router = useRouter();
  const night = sky.light === "night";
  const Sky = ICON[sky.greeting];
  const course = pick.course;
  const next = course?.next;
  const key = `hero.${fresh ? "fresh" : pick.mode}${name ? "" : "NoName"}`;
  const pct = course ? percentOf(course) : 0;
  const strong = night ? "text-white" : "text-ink";
  const body = night ? "text-white/90" : "text-fg-muted";

  const detail = course
    ? [
        next ? t("hero.next", { ch: next.sectionPosition, b: next.lessonPosition, lesson: next.lessonTitle }) : "",
        pick.mode === "resume" && next?.lessonType === "VIDEO" && next.positionSeconds ? t("hero.stoppedAt", { at: mmss(next.positionSeconds) }) : "",
      ].filter(Boolean)
    : [];

  return (
    <View className="overflow-hidden rounded-xl bg-ink">
      <Image source={STILL[sky.light]} contentFit="cover" contentPosition={{ left: "50%", top: "20%" }} className="absolute inset-0 size-full" />
      <Wash
        id="hill-wash"
        stops={night ? [[0, "#0a0c28", 0.4], [0.46, "#0a0c28", 0.82], [1, "#0a0c28", 0.82]] : [[0, "#fffaf0", 0.5], [0.46, "#fffaf0", 0.9], [1, "#fffaf0", 0.9]]}
      />
      <View className="items-start gap-3 px-5 pb-6 pt-32">
        <View className={`h-8 flex-row items-center gap-1.5 rounded-full px-3 ${night ? "bg-ink/70" : "bg-white/80"}`}>
          <Sky size={16} color={night ? colors.white : colors.ink} />
          <Text className={`font-sans-bold text-sm ${strong}`}>
            {sky.time} · {t(`sky.${sky.greeting}`)}
          </Text>
        </View>
        <Tagged text={t(key, { name })} em={night ? "text-pop" : "text-brand"} className={`font-sans-extrabold text-[28px] leading-9 tracking-tight ${strong}`} b="" />
        {course ? (
          <Text className={`font-sans-medium text-base ${body}`}>
            <RNText className={`font-sans-bold ${strong}`}>{course.title}</RNText>
            {detail.map((d) => ` · ${d}`).join("")}
          </Text>
        ) : null}
        <View className="w-full items-start gap-3 pt-3">
          {course ? (
            <Button
              variant="tactile"
              size="lg"
              icon={Play}
              label={`${t(pick.mode === "start" ? "hero.startCta" : "hero.resumeCta")}${next?.remainingMinutes ? ` · ${t("hero.minutes", { n: next.remainingMinutes })}` : ""}`}
              onPress={() => router.push(next ? { pathname: "/learn/[courseId]", params: { courseId: course.courseId, lessonId: next.lessonId } } : `/learn/${course.courseId}`)}
            />
          ) : (
            <Button variant="tactile" size="lg" icon={Compass} label={t(fresh ? "hero.exploreFirst" : "hero.explore")} onPress={() => router.push("/courses")} />
          )}
          {course ? (
            <View className="w-56 gap-1.5">
              <Text className={`font-sans-bold text-sm ${body}`}>{t("hero.progress", { pct, done: course.completedItems, total: course.totalItems })}</Text>
              <View accessibilityRole="progressbar" accessibilityLabel={t("hero.progressLabel", { course: course.title })} className={`h-2 overflow-hidden rounded-full ${night ? "bg-white/25" : "bg-ink/15"}`}>
                <View className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
