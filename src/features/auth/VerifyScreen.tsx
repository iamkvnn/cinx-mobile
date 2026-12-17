import { useLocalSearchParams, useRouter } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button, Text } from "@/shared/ui";
import { AuthScreen, CodeField, FormError } from "./components";
import { mobileDevice } from "./device";
import { authMessage } from "./messages";
import { startSession } from "./session";
import { useCountdown } from "./use-countdown";

/** Nhập mã 6 số: the code mailed after registering (or after a sign-in with an unverified email). */
export function VerifyScreen() {
  const { t, i18n } = useTranslation("auth");
  const { t: tm } = useTranslation("mAuth");
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; resend?: string; mailed?: string }>();
  const email = params.email ?? "";
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string | undefined>(params.mailed ? tm("verify.mailed") : undefined);
  const [busy, setBusy] = useState(false);
  const [left, startCountdown] = useCountdown(Number(params.resend) || 0);

  async function verify(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError(undefined);
    setInfo(undefined);
    try {
      await startSession(await AuthApi.verifyEmail({ ...mobileDevice(), email, code: value }));
    } catch (e) {
      const problem = authProblem(e);
      setError(authMessage(e, problem));
      if (problem?.code === "CODE_INVALID") {
        setCode("");
        setAttempt((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(undefined);
    setInfo(undefined);
    try {
      const sent = await AuthApi.resendCode({ email, purpose: "VERIFY_EMAIL", locale: i18n.language === "en" ? "en" : "vi" });
      startCountdown(sent.resendAfterSeconds);
      setCode("");
      setAttempt((n) => n + 1);
      setInfo(t("verify.resent", { email }));
    } catch (e) {
      const problem = authProblem(e);
      if (problem?.code === "RESEND_TOO_SOON") startCountdown(problem.retryAfterSeconds ?? 60);
      setError(authMessage(e, problem));
    }
  }

  return (
    <AuthScreen
      title={t("verify.title")}
      icon={MailCheck}
      subtitle={<Trans t={t} i18nKey="verify.sub" values={{ email }} components={{ b: <Text className="font-sans-bold text-fg" /> }} />}
    >
      <View className="gap-4">
        <CodeField key={attempt} value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void verify(v)} error={!!error} disabled={busy} label={t("verify.groupLabel")} />
        {error ? <FormError>{error}</FormError> : null}
        {info && !error ? <Text accessibilityRole="alert" className="font-sans-semibold text-sm text-ok-strong">{info}</Text> : null}
        <Button variant="tactile" size="lg" label={t("verify.submit")} loading={busy} disabled={code.length !== 6} onPress={() => void verify(code)} />
      </View>
      <View className="items-center gap-3">
        <Button variant="ghost" label={left > 0 ? t("verify.resendIn", { count: left }) : t("verify.resend")} disabled={left > 0 || busy} onPress={() => void resend()} />
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.back()}>
          <Text className="font-sans-bold text-sm text-brand">{t("verify.changeEmail")}</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}
