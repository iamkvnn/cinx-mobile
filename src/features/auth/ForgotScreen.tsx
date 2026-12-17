import { useLocalSearchParams, useRouter } from "expo-router";
import { KeyRound } from "lucide-react-native";
import { useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, View, type TextInputInstance } from "react-native";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button, Text } from "@/shared/ui";
import { AuthScreen, CodeField, EmailField, FormError, PasswordField, PasswordStrength } from "./components";
import { mobileDevice } from "./device";
import { useLoginOutcome } from "./flow";
import { authMessage, EMAIL_PATTERN } from "./messages";
import { useCountdown } from "./use-countdown";

/** Quên mật khẩu: the email first, then the code and the new password; it also signs the user in. */
export function ForgotScreen() {
  const { t, i18n } = useTranslation("auth");
  const router = useRouter();
  const outcome = useLoginOutcome();
  const params = useLocalSearchParams<{ email?: string }>();
  const locale = i18n.language === "en" ? "en" : "vi";
  const passwordRef = useRef<TextInputInstance>(null);
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState(params.email ?? "");
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [codeError, setCodeError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [left, startCountdown] = useCountdown(0);

  async function send() {
    if (busy) return;
    const address = email.trim();
    if (!EMAIL_PATTERN.test(address)) return setEmailError(address ? t("errors.emailInvalid") : t("errors.required"));
    setBusy(true);
    setFormError(undefined);
    setEmailError(undefined);
    try {
      const sent = await AuthApi.forgotPassword({ email: address, locale });
      setEmail(address);
      startCountdown(sent.resendAfterSeconds);
      setStep("reset");
      setInfo(t("forgot.sent"));
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "RESEND_TOO_SOON") startCountdown(problem.retryAfterSeconds ?? 60);
      setFormError(authMessage(error, problem));
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (busy) return;
    setCodeError(undefined);
    setPasswordError(undefined);
    setFormError(undefined);
    if (code.length !== 6) return setCodeError(t("errors.required"));
    if (password.length < 8 || password.length > 128) return setPasswordError(t("errors.LENGTH"));
    setBusy(true);
    try {
      await outcome(await AuthApi.resetPassword({ ...mobileDevice(), email, code, newPassword: password }));
    } catch (error) {
      const problem = authProblem(error);
      const message = authMessage(error, problem);
      if (problem?.code === "WEAK_PASSWORD") setPasswordError(message);
      else if (problem?.code === "CODE_INVALID" || problem?.code === "CODE_EXPIRED") {
        setCodeError(message);
        if (problem.code === "CODE_INVALID") {
          setCode("");
          setAttempt((n) => n + 1);
        }
      } else setFormError(message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setInfo(undefined);
    setCodeError(undefined);
    try {
      const sent = await AuthApi.resendCode({ email, purpose: "RESET_PASSWORD", locale });
      startCountdown(sent.resendAfterSeconds);
      setCode("");
      setAttempt((n) => n + 1);
      setInfo(t("verify.resent", { email }));
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "RESEND_TOO_SOON") startCountdown(problem.retryAfterSeconds ?? 60);
      setCodeError(authMessage(error, problem));
    }
  }

  if (step === "email") {
    return (
      <AuthScreen title={t("forgot.title")} subtitle={t("forgot.sub")} icon={KeyRound}>
        <View className="gap-4">
          <EmailField value={email} onChangeText={(v) => { setEmail(v); setEmailError(undefined); }} error={emailError} returnKeyType="send" onSubmitEditing={() => void send()} editable={!busy} autoFocus={!email} />
          {formError ? <FormError>{formError}</FormError> : null}
          <Button variant="tactile" size="lg" label={t("forgot.send")} loading={busy} onPress={() => void send()} />
        </View>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.back()} className="self-center">
          <Text className="font-sans-bold text-sm text-brand">{t("common.backToLogin")}</Text>
        </Pressable>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title={t("forgot.resetTitle")}
      icon={KeyRound}
      subtitle={<Trans t={t} i18nKey="forgot.resetSub" values={{ email }} components={{ b: <Text className="font-sans-bold text-fg" /> }} />}
    >
      <View className="gap-4">
        <View className="gap-1.5">
          <Text className="font-sans-semibold text-sm">{t("forgot.code")}</Text>
          <CodeField key={attempt} value={code} onChange={(v) => { setCode(v); setCodeError(undefined); }} onComplete={() => passwordRef.current?.focus()} error={!!codeError} disabled={busy} label={t("verify.groupLabel")} />
          {codeError ? <Text accessibilityRole="alert" className="font-sans-semibold text-sm text-bad-strong">{codeError}</Text> : null}
          {info && !codeError ? <Text className="font-sans text-sm text-ok-strong">{info}</Text> : null}
        </View>
        <View className="gap-2.5">
          <PasswordField ref={passwordRef} fresh label={t("common.newPassword")} value={password} onChangeText={(v) => { setPassword(v); setPasswordError(undefined); }} error={passwordError} returnKeyType="go" onSubmitEditing={() => void reset()} editable={!busy} />
          <PasswordStrength password={password} />
        </View>
        {formError ? <FormError>{formError}</FormError> : null}
        <Button variant="tactile" size="lg" label={t("forgot.reset")} loading={busy} onPress={() => void reset()} />
      </View>
      <View className="items-center gap-3">
        <Button variant="ghost" label={left > 0 ? t("verify.resendIn", { count: left }) : t("verify.resend")} disabled={left > 0 || busy} onPress={() => void resend()} />
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => { setStep("email"); setCode(""); setInfo(undefined); setFormError(undefined); }}>
          <Text className="font-sans-bold text-sm text-brand">{t("forgot.otherEmail")}</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}
