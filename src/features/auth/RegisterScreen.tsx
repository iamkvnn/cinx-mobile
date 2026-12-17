import { useRouter } from "expo-router";
import { UserRound } from "lucide-react-native";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type TextInputInstance } from "react-native";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button, Text } from "@/shared/ui";
import { AuthField, AuthScreen, EmailField, FormError, OrDivider, PasswordField, PasswordStrength } from "./components";
import { GoogleButton } from "./GoogleButton";
import { googleEnabled } from "./google";
import { authMessage, EMAIL_PATTERN } from "./messages";

type Errors = { displayName?: string; email?: string; password?: string };

/** Tạo tài khoản: name, email and password; the next screen asks for the code mailed to the address. */
export function RegisterScreen() {
  const { t, i18n } = useTranslation("auth");
  const router = useRouter();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const clear = (key: keyof Errors) => setErrors((e) => ({ ...e, [key]: undefined }));

  async function submit() {
    if (busy) return;
    const address = email.trim();
    const found: Errors = {};
    if (!displayName.trim()) found.displayName = t("errors.required");
    if (!EMAIL_PATTERN.test(address)) found.email = address ? t("errors.emailInvalid") : t("errors.required");
    if (password.length < 8 || password.length > 128) found.password = t("errors.LENGTH");
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const sent = await AuthApi.register({ displayName: displayName.trim(), email: address, password, locale: i18n.language === "en" ? "en" : "vi" });
      router.push({ pathname: "/verify", params: { email: address, resend: String(sent.resendAfterSeconds) } });
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "EMAIL_TAKEN") setErrors({ email: t("errors.EMAIL_TAKEN") });
      else if (problem?.code === "WEAK_PASSWORD") setErrors({ password: authMessage(error, problem) });
      else if (problem?.code === "VALIDATION_FAILED" && Object.keys(problem.fields).length) {
        setErrors({ displayName: problem.fields.displayName, email: problem.fields.email, password: problem.fields.password });
        setFormError(authMessage(error, problem));
      } else setFormError(authMessage(error, problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen title={t("register.title")} subtitle={t("register.sub")} icon={UserRound}>
      <View className="gap-4">
        <AuthField
          label={t("common.displayName")}
          value={displayName}
          onChangeText={(v) => { setDisplayName(v); clear("displayName"); }}
          error={errors.displayName}
          placeholder={t("common.displayNamePlaceholder")}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          maxLength={80}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
          editable={!busy}
        />
        <EmailField
          ref={emailRef}
          value={email}
          onChangeText={(v) => { setEmail(v); clear("email"); }}
          error={errors.email}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!busy}
        />
        <View className="gap-2.5">
          <PasswordField
            ref={passwordRef}
            fresh
            value={password}
            onChangeText={(v) => { setPassword(v); clear("password"); }}
            error={errors.password}
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            editable={!busy}
          />
          <PasswordStrength password={password} />
        </View>
        {formError ? <FormError>{formError}</FormError> : null}
        <Button variant="tactile" size="lg" label={t("register.submit")} loading={busy} disabled={googleBusy} onPress={() => void submit()} />
      </View>
      {googleEnabled ? (
        <View className="gap-4">
          <OrDivider />
          <GoogleButton disabled={busy} onBusy={setGoogleBusy} onError={setFormError} />
        </View>
      ) : null}
      <View className="flex-row flex-wrap items-center justify-center gap-1.5">
        <Text className="font-sans text-sm text-fg-muted">{t("register.haveAccount")}</Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.replace("/login")}>
          <Text className="font-sans-bold text-sm text-brand">{t("register.login")}</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}
