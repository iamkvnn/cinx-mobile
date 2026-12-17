import { Redirect, useRouter } from "expo-router";
import { ShieldCheck } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button, Text } from "@/shared/ui";
import { AuthField, AuthScreen, CodeField, FormError } from "./components";
import { useChallengeStore } from "./flow";
import { authMessage } from "./messages";
import { startSession } from "./session";
import { TotpEnroll } from "./TotpEnroll";

/** Mã 2 lớp: the second step of a sign-in, a TOTP or recovery code, or the forced setup of TOTP for staff roles. */
export function MfaScreen() {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const challenge = useChallengeStore((s) => s.challenge);
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (!challenge) return <Redirect href="/login" />;

  async function submit(value: string) {
    if (busy || !challenge) return;
    const clean = recovery ? value.trim().toLowerCase() : value;
    if (!clean || (!recovery && clean.length !== 6)) return;
    setBusy(true);
    setError(undefined);
    try {
      await startSession(await AuthApi.loginMfa({ challengeToken: challenge.token, code: clean }));
      useChallengeStore.getState().set(null);
    } catch (e) {
      setError(authMessage(e, authProblem(e)));
      if (!recovery) {
        setCode("");
        setAttempt((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.back()} className="self-center">
      <Text className="font-sans-bold text-sm text-brand">{t("common.backToLogin")}</Text>
    </Pressable>
  );

  if (challenge.setup) {
    return (
      <AuthScreen title={t("mfa.setupTitle")} subtitle={t("mfa.setupSub")} icon={ShieldCheck}>
        <TotpEnroll
          challengeToken={challenge.token}
          onDone={(tokens) => {
            useChallengeStore.getState().set(null);
            if (tokens) void startSession(tokens);
            else router.back();
          }}
        />
        {back}
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title={t("mfa.title")} subtitle={recovery ? t("mfa.recoverySub") : t("mfa.sub")} icon={ShieldCheck}>
      <View className="gap-4">
        {recovery ? (
          <AuthField
            label={t("mfa.recoveryLabel")}
            value={code}
            onChangeText={(v) => { setCode(v); setError(undefined); }}
            placeholder={t("mfa.recoveryPlaceholder")}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={16}
            autoFocus
            returnKeyType="go"
            onSubmitEditing={() => void submit(code)}
            editable={!busy}
          />
        ) : (
          <CodeField key={attempt} value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void submit(v)} error={!!error} disabled={busy} label={t("mfa.groupLabel")} />
        )}
        {error ? <FormError>{error}</FormError> : null}
        <Button variant="tactile" size="lg" label={t("mfa.submit")} loading={busy} disabled={recovery ? !code.trim() : code.length !== 6} onPress={() => void submit(code)} />
      </View>
      <View className="items-center gap-3">
        <Button variant="ghost" label={recovery ? t("mfa.useApp") : t("mfa.useRecovery")} onPress={() => { setRecovery((v) => !v); setCode(""); setError(undefined); setAttempt((n) => n + 1); }} />
        {back}
      </View>
    </AuthScreen>
  );
}
