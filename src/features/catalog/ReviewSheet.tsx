import { Star } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Pressable, ScrollView, Text as RNText, TextInput, View } from "react-native";
import { Button, colors, haptic, Sheet } from "@/shared/ui";

export const MIN_REVIEW = 10;

export type ReviewValue = { rating: number; content: string };

/** Rating and text for one review of the course; opens empty, or filled when editing (cinx-web ReviewComposer rules). */
export function ReviewSheet({ open, initial, onClose, onSubmit }: { open: boolean; initial?: ReviewValue; onClose: () => void; onSubmit: (value: ReviewValue) => void }) {
  const { t } = useTranslation(["course", "mEngage"]);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [content, setContent] = useState(initial?.content ?? "");
  const words = t("course:composer.words", { returnObjects: true }) as string[];
  const length = content.trim().length;
  const valid = rating >= 1 && length >= MIN_REVIEW;

  return (
    <Sheet open={open} onClose={onClose} title={t(initial ? "mEngage:review.sheetEdit" : "mEngage:review.sheetNew")}>
      <KeyboardAvoidingView behavior="padding">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 px-5 pb-2 pt-1">
          <RNText className="font-sans-semibold text-sm text-fg-muted">{t("course:composer.text")}</RNText>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("course:composer.stars")} className="flex-row items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                accessibilityRole="radio"
                accessibilityState={{ checked: rating === n }}
                accessibilityLabel={t("course:composer.star", { n })}
                hitSlop={4}
                onPress={() => {
                  haptic.select();
                  setRating(n);
                }}
                className="size-11 items-center justify-center"
              >
                <Star size={32} color={n <= rating ? colors.star : colors.lineStrong} fill={n <= rating ? colors.star : "none"} />
              </Pressable>
            ))}
            {rating > 0 ? <RNText className="ml-1 flex-1 font-sans-bold text-sm text-warn-strong">{t("course:composer.score", { n: rating, word: words[rating - 1] })}</RNText> : null}
          </View>
          <TextInput
            value={content}
            onChangeText={setContent}
            multiline
            maxLength={2000}
            textAlignVertical="top"
            placeholder={t("course:composer.placeholder")}
            accessibilityLabel={t("course:composer.placeholder")}
            placeholderTextColor={colors.fgSubtle}
            className="min-h-28 rounded-lg border border-line-strong bg-canvas px-4 py-3 font-sans text-base text-fg"
          />
          {length > 0 && length < MIN_REVIEW ? <RNText className="font-sans-semibold text-xs text-fg-subtle">{t("course:composer.min")}</RNText> : null}
          <Button label={initial ? t("course:composer.save") : t("course:composer.submit")} disabled={!valid} onPress={() => onSubmit({ rating, content: content.trim() })} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
  );
}
