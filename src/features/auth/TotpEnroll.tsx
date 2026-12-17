import { useQuery } from "@tanstack/react-query";
import { ExternalLink, ShieldCheck, TriangleAlert } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Linking, View } from "react-native";
import type { TokenResponse } from "@/shared/api/auth-types";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button, colors, Icon, Text } from "@/shared/ui";
import { CodeField, FormError } from "./components";
import { authMessage } from "./messages";

/** The ten recovery codes, shown once. Selectable, so a long press copies them (the app has no clipboard module). */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation("auth");
  return (
    <View className="gap-4">
      <View className="flex-row items-start gap-3 rounded-lg bg-warn-subtle p-4">
        <Icon icon={TriangleAlert} size={18} color={colors.warn} />
        <View className="flex-1 gap-0.5">
          <Text className="font-sans-bold text-base text-warn-strong">{t("totp.recoveryTitle")}</Text>
          <Text className="font-sans text-sm text-warn-strong">{t("totp.recoveryText")}</Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {codes.map((code) => (
          <View key={code} className="w-[48%] rounded-lg bg-soft px-3 py-2.5">
            <Text selectable className="text-center font-sans-bold text-base text-fg" style={{ letterSpacing: 1 }}>{code}</Text>
          </View>
        ))}
      </View>
      <Button variant="tactile" size="lg" label={t("totp.recoveryDone")} onPress={onDone} />
    </View>
  );
}

/**
 * Turns on TOTP: the key to add to an authenticator app, a confirming code, then the recovery codes. Used signed in
 * (Bảo mật) and inside a MFA_SETUP_REQUIRED challenge (`challengeToken`), where finishing also hands back the tokens.
 * There is no QR here: the key is typed in, or the setup link opens the authenticator app on this phone.
 */
export function TotpEnroll({ challengeToken, onDone }: { challengeToken?: string; onDone: (tokens?: TokenResponse) => void }) {
  const { t } = useTranslation("auth");
  const { t: tm } = useTranslation("mAuth");
  const setup = useQuery({
    queryKey: ["auth", "totp-setup", challengeToken ?? "me"],
    queryFn: () => AuthApi.setupTotp(challengeToken),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<{ codes: string[]; tokens?: TokenResponse }>();

  async function confirm(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await AuthApi.confirmTotp({ code: value, challengeToken });
      setDone({ codes: result.recoveryCodes, tokens: result.tokens });
    } catch (e) {
      const problem = authProblem(e);
      setError(authMessage(e, problem));
      if (problem?.code === "TOTP_INVALID" || problem?.code === "CODE_INVALID") setCode("");
    } finally {
      setBusy(false);
    }
  }

  async function openApp(uri: string) {
    setError(undefined);
    try {
      await Linking.openURL(uri);
    } catch {
      setError(tm("totp.noApp"));
    }
  }

  if (done) return <RecoveryCodes codes={done.codes} onDone={() => onDone(done.tokens)} />;
  if (setup.isPending) return <View className="items-center py-8"><ActivityIndicator color={colors.brand} /></View>;
  if (setup.isError) {
    const problem = authProblem(setup.error);
    return (
      <View className="items-start gap-3">
        <FormError>{problem?.code ? authMessage(setup.error, problem) : t("totp.loadFailed")}</FormError>
        <Button variant="secondary" label={t("totp.retry")} onPress={() => void setup.refetch()} />
      </View>
    );
  }

  const { secret, otpauthUri } = setup.data;
  return (
    <View className="gap-5">
      <View className="gap-3">
        <View className="flex-row items-center gap-2">
          <Icon icon={ShieldCheck} size={18} color={colors.brand} />
          <Text className="font-sans-bold text-base">{t("totp.stepApp")}</Text>
        </View>
        <Text className="font-sans text-sm text-fg-muted">{t("totp.appHelp")}</Text>
        <View className="gap-1.5 rounded-lg bg-soft p-4">
          <Text className="font-sans-semibold text-xs text-fg-muted">{t("totp.secretLabel")}</Text>
          <Text selectable className="font-sans-bold text-lg text-fg" style={{ letterSpacing: 1.5 }}>{secret.match(/.{1,4}/g)?.join(" ")}</Text>
        </View>
        <View className="flex-row">
          <Button variant="secondary" icon={ExternalLink} label={t("totp.openApp")} onPress={() => void openApp(otpauthUri)} />
        </View>
      </View>
      <View className="gap-3">
        <Text className="font-sans-bold text-base">{t("totp.stepCode")}</Text>
        <Text className="font-sans text-sm text-fg-muted">{t("totp.codeHelp")}</Text>
        <CodeField value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void confirm(v)} error={!!error} disabled={busy} label={t("mfa.groupLabel")} autoFocus={false} />
        {error ? <FormError>{error}</FormError> : null}
        <Button variant="tactile" size="lg" label={t("totp.confirm")} loading={busy} disabled={code.length !== 6} onPress={() => void confirm(code)} />
      </View>
    </View>
  );
}
