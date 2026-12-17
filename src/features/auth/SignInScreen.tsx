import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ImageBackground, Text, View } from "react-native";
import { Button, Logo } from "@/shared/ui";
import { SafeAreaView } from "@/shared/ui/styled";
import { GoogleButton } from "./GoogleButton";

const HILL = require("../../../assets/images/landing/still-day-phone.webp");

/** The signed-out entry, drawn after cinx-web's guest landing (HillHero): the hill still, the headline, the CTA. */
export function SignInScreen() {
  const { t } = useTranslation("home");
  const { t: tc } = useTranslation("common");
  const router = useRouter();
  const [failed, setFailed] = useState<string>();
  const [googleBusy, setGoogleBusy] = useState(false);

  return (
    <ImageBackground source={HILL} resizeMode="cover" className="flex-1 bg-canvas">
      <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
        <View className="h-16 flex-row items-center border-b border-line bg-surface/90 px-4">
          <Logo />
        </View>

        <View className="flex-1 justify-end gap-4 px-6 pb-6">
          <View className="flex-row items-center gap-2 self-start rounded-full bg-surface/85 py-1 pl-1 pr-3">
            <View className="rounded-full bg-pop px-2.5 py-0.5">
              <Text className="font-sans-extrabold text-xs text-on-pop">{t("hero.eyebrowTag")}</Text>
            </View>
            <Text className="font-sans-semibold text-sm text-fg-muted">{t("hero.eyebrow")}</Text>
          </View>

          <Text className="font-sans-extrabold text-4xl leading-tight tracking-tight text-fg">
            {t("hero.titleBefore")}
            <Text className="text-brand underline">{t("hero.titleEmphasis")}</Text>
            {t("hero.titleAfter")}
          </Text>

          {failed ? (
            <View className="rounded-lg bg-bad-subtle px-4 py-3">
              <Text className="font-sans-semibold text-sm text-bad-strong">{failed}</Text>
            </View>
          ) : null}

          <Button variant="pop" size="lg" label={t("hero.cta")} disabled={googleBusy} onPress={() => router.push("/register")} className="self-start" />

          <View className="gap-3 rounded-xl bg-surface p-3">
            <Button variant="tactile" size="lg" label={tc("nav.signIn")} disabled={googleBusy} onPress={() => router.push("/login")} />
            <GoogleButton onBusy={setGoogleBusy} onError={setFailed} />
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}
