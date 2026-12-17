import { useRouter } from "expo-router";
import { LogIn } from "lucide-react-native";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type TextInputInstance } from "react-native";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button, Text } from "@/shared/ui";
import { AuthScreen, EmailField, FormError, OrDivider, PasswordField } from "./components";
import { mobileDevice } from "./device";
import { useLoginOutcome } from "./flow";
import { GoogleButton } from "./GoogleButton";
import { authMessage, EMAIL_PATTERN } from "./messages";
import { googleEnabled } from "./google";

/** Đăng nhập: email and password, with the way to a new account or a forgotten password. */
export function LoginScreen() {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const outcome = useLoginOutcome();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setFormError(undefined);
    const address = email.trim();
    const invalidEmail = !EMAIL_PATTERN.test(address);
    setEmailError(invalidEmail ? (address ? t("errors.emailInvalid") : t("errors.required")) : undefined);
    setPasswordError(password ? undefined : t("errors.required"));
    if (invalidEmail || !password) return;
    setBusy(true);
    try {
      await outcome(await AuthApi.login({ ...mobileDevice(), email: address, password }));
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "EMAIL_NOT_VERIFIED") router.push({ pathname: "/verify", params: { email: address, resend: "60", mailed: "1" } });
      else setFormError(authMessage(error, problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen title={t("login.title")} subtitle={t("login.sub")} icon={LogIn}>
      <View className="gap-4">
        <EmailField
          value={email}
          onChangeText={(v) => { setEmail(v); setEmailError(undefined); }}
          error={emailError}
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!busy}
        />
        <PasswordField
          ref={passwordRef}
          value={password}
          onChangeText={(v) => { setPassword(v); setPasswordError(undefined); }}
          error={passwordError}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          editable={!busy}
        />
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push({ pathname: "/forgot", params: { email: email.trim() } })} className="self-end">
          <Text className="font-sans-bold text-sm text-brand">{t("login.forgot")}</Text>
        </Pressable>
        {formError ? <FormError>{formError}</FormError> : null}
        <Button variant="tactile" size="lg" label={t("login.submit")} loading={busy} disabled={googleBusy} onPress={() => void submit()} />
      </View>
      {googleEnabled ? (
        <View className="gap-4">
          <OrDivider />
          <GoogleButton disabled={busy} onBusy={setGoogleBusy} onError={setFormError} />
        </View>
      ) : null}
      <View className="flex-row flex-wrap items-center justify-center gap-1.5">
        <Text className="font-sans text-sm text-fg-muted">{t("login.noAccount")}</Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.replace("/register")}>
          <Text className="font-sans-bold text-sm text-brand">{t("login.register")}</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}
