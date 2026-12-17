import { Check, Lock, Play } from "lucide-react-native";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Button, Hairline, Text, colors } from "@/shared/ui";
import type { JourneyLesson } from "./model";
import { KIND_ICON } from "./PlayerJourney";

interface Props {
  lesson: JourneyLesson;
  prerequisites: { lesson: JourneyLesson; done: boolean }[];
  onOpen: (lessonId: string) => void;
}

/** What opens a lesson locked by prerequisites; submitting a quiz or assignment is enough. */
export function LockedLesson({ lesson, prerequisites, onOpen }: Props) {
  const { t } = useTranslation("player");
  const firstOpen = prerequisites.find((p) => !p.done);
  return (
    <View className="items-center gap-2.5 rounded-xl bg-surface px-5 py-8">
      <View className="size-14 items-center justify-center rounded-xl bg-brand-subtle">
        <Lock size={26} color={colors.brand} />
      </View>
      <Text className="mt-1 text-center font-sans-extrabold text-2xl">
        {t("locked.title")}
      </Text>
      <Text className="font-sans text-center text-base leading-relaxed text-fg-muted">
        <Trans
          t={t}
          i18nKey="locked.text"
          values={{ title: lesson.title }}
          components={{ b: <Text className="font-sans-bold text-base" /> }}
        />
      </Text>
      <View className="my-2 w-full overflow-hidden rounded-lg bg-soft">
        {prerequisites.map(({ lesson: p, done }, i) => {
          const Icon = KIND_ICON[p.kind];
          return (
            <View key={p.id}>
              {i > 0 ? <Hairline inset={45.5} end={12.25} /> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => onOpen(p.id)}
                className="min-h-12 flex-row items-center gap-2.5 px-3.5 py-2 active:bg-line"
              >
                <View
                  className={`size-7 items-center justify-center rounded-md ${done ? "bg-pop" : "bg-surface"}`}
                >
                  {done ? (
                    <Check size={14} color={colors.onPop} strokeWidth={3} />
                  ) : (
                    <Icon size={14} color={colors.fgSubtle} />
                  )}
                </View>
                <Text
                  numberOfLines={2}
                  className={`flex-1 font-sans-bold text-sm ${done ? "text-fg-muted" : ""}`}
                >
                  {p.title}
                </Text>
                <Text className="font-sans-semibold text-xs text-fg-subtle">
                  {done
                    ? t("locked.done")
                    : [
                        t(`head.type.${p.kind}`),
                        p.minutes ? t("head.minutes", { m: p.minutes }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {firstOpen ? (
        <Button
          variant="tactile"
          size="lg"
          icon={Play}
          label={t("locked.go", { title: firstOpen.lesson.title })}
          onPress={() => onOpen(firstOpen.lesson.id)}
          className="self-stretch"
        />
      ) : null}
    </View>
  );
}
