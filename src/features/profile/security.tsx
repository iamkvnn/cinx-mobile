import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, KeyRound, LogOut, RefreshCw, ShieldCheck, Smartphone, WifiOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, KeyboardAvoidingView, ScrollView, View } from "react-native";
import {
  authMessage, CodeField, FormError, mobileDevice, PasswordField, PasswordStrength, startSession, TotpEnroll, useCountdown,
} from "@/features/auth";
import { agoLabel, serverTime } from "@/features/notifications/time";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import type { AuthSession } from "@/shared/api/auth-types";
import { Badge, Button, EmptyState, ListGroup, Sheet, Skeleton, Text } from "@/shared/ui";
import { Row, SheetList } from "./rows";
import { confirmSignOut } from "./sections";
import { localeOf } from "@/shared/i18n";
import { rootKeys } from "@/shared/query/keys";

const securityKey = ["auth", "security"] as const;
const sessionsKey = ["auth", "sessions"] as const;

type Panel = "password" | "setPassword" | "totpOn" | "totpOff" | null;

/** Bảo mật: password, Google, two-step verification, the devices signed in, and sign-out, as settings rows. */
export function SecuritySection() {
  const { t } = useTranslation(["profile", "mEngage", "mApp"]);
  const security = useQuery({ queryKey: securityKey, queryFn: AuthApi.getSecurity, staleTime: 60_000 });
  const [panel, setPanel] = useState<Panel>(null);
  const close = () => setPanel(null);
  const info = security.data;

  if (security.isPending) {
    return (
      <View accessibilityState={{ busy: true }} className="gap-6">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </View>
    );
  }
  if (security.isError || !info) {
    return <EmptyState lucide={WifiOff} title={t("profile:security.securityError")} body={t("profile:security.devicesErrorText")} action={<Button icon={RefreshCw} label={t("profile:security.retry")} onPress={() => void security.refetch()} className="mt-2" />} />;
  }

  const totpFooter = info.totpRequired ? t("profile:security.totpRequired") : info.totpEnabled ? (info.recoveryCodesLeft != null ? t("profile:security.totpOn", { count: info.recoveryCodesLeft }) : undefined) : t("profile:security.totpOff");
  return (
    <>
      <ListGroup title={t("profile:v2.groups.signIn")} footer={info.hasPassword ? t("profile:security.passwordText") : t("profile:security.passwordNone")}>
        <Row icon={KeyRound} label={info.hasPassword ? t("profile:security.passwordAction") : t("profile:security.passwordSet")} onPress={() => setPanel(info.hasPassword ? "password" : "setPassword")} />
        {info.googleLinked ? <Row icon={Globe} label={t("profile:security.google")} detail={t("profile:security.googleLinked")} chevron={false} /> : null}
      </ListGroup>

      <ListGroup title={t("profile:security.groupTotp")} footer={totpFooter}>
        <Row
          icon={ShieldCheck}
          label={t("profile:security.totp")}
          detail={info.totpRequired ? t("mApp:profile.security.required") : info.totpEnabled ? t("mApp:profile.security.on") : t("mApp:profile.security.off")}
          onPress={info.totpRequired ? undefined : () => setPanel(info.totpEnabled ? "totpOff" : "totpOn")}
        />
      </ListGroup>

      <Devices />

      <ChangePasswordSheet open={panel === "password"} onClose={close} />
      <SetPasswordSheet open={panel === "setPassword"} email={info.email} onClose={close} />
      <TotpOnSheet open={panel === "totpOn"} onClose={close} />
      <TotpOffSheet open={panel === "totpOff"} onClose={close} />
    </>
  );
}

// --- devices -------------------------------------------------------------------------------------------------

const clientIcon = (client: AuthSession["client"]) => (client === "mobile" ? Smartphone : client === "admin" ? ShieldCheck : Globe);

/** The devices signed in as rows (a tap on another device opens its details and sign-out), then the sign-out group. */
function Devices() {
  const { t, i18n } = useTranslation(["profile", "common", "mApp"]);
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: sessionsKey, queryFn: AuthApi.listSessions });
  const [openId, setOpenId] = useState<string | null>(null);
  const failed = () => Alert.alert(t("security.actionFailed"));
  const revokeOne = useMutation({
    mutationFn: AuthApi.revokeSession,
    onSuccess: () => {
      setOpenId(null);
      return queryClient.invalidateQueries({ queryKey: sessionsKey });
    },
    onError: failed,
  });
  const revokeOthers = useMutation({
    mutationFn: AuthApi.revokeOtherSessions,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionsKey }),
    onError: failed,
  });

  const nameOf = (s: AuthSession) => s.deviceName || t("security.unnamedDevice");
  const whenOf = (s: AuthSession) => agoLabel(t, i18n.language, s.lastUsedAt) || t("security.justNow");
  function confirmOthers() {
    Alert.alert(t("security.signOutOthersTitle"), t("security.signOutOthersText"), [
      { text: t("security.cancel"), style: "cancel" },
      { text: t("security.signOutOthers"), style: "destructive", onPress: () => revokeOthers.mutate() },
    ]);
  }

  const list = sessions.data ?? [];
  const others = list.filter((s) => !s.current);
  const opened = list.find((s) => s.id === openId);
  const signOut = (
    <ListGroup>
      {others.length ? <Row icon={LogOut} danger label={t("security.signOutOthers")} chevron={false} disabled={revokeOthers.isPending} onPress={confirmOthers} /> : null}
      <Row icon={LogOut} danger label={t("security.logout")} chevron={false} onPress={() => confirmSignOut(t)} />
    </ListGroup>
  );

  if (sessions.isPending) {
    return (
      <>
        <Skeleton className="h-32 rounded-xl" />
        {signOut}
      </>
    );
  }
  if (sessions.isError) {
    return (
      <>
        <EmptyState lucide={WifiOff} title={t("security.devicesError")} body={t("security.devicesErrorText")} action={<Button icon={RefreshCw} label={t("security.retry")} onPress={() => void sessions.refetch()} className="mt-2" />} />
        {signOut}
      </>
    );
  }
  return (
    <>
      <ListGroup title={t("security.groupDevices")} footer={others.length ? undefined : t("security.onlyThis")}>
        {list.map((s) => (
          <Row
            key={s.id}
            icon={clientIcon(s.client)}
            label={nameOf(s)}
            sub={`${t(`security.client.${s.client}`)} · ${whenOf(s)}`}
            trailing={s.current ? <Badge tone="ok" label={t("security.thisDevice")} /> : undefined}
            chevron={!s.current}
            onPress={s.current ? undefined : () => setOpenId(s.id)}
          />
        ))}
      </ListGroup>

      {signOut}

      <Sheet open={opened !== undefined} onClose={() => setOpenId(null)} title={opened ? nameOf(opened) : undefined}>
        {opened ? (
          <View className="gap-4 pb-2">
            <SheetList>
              <Row label={t("mApp:profile.security.type")} detail={t(`security.client.${opened.client}`)} chevron={false} />
              <Row label={t("mApp:profile.security.lastUsed")} detail={whenOf(opened)} chevron={false} />
              <Row label={t("mApp:profile.security.signedInAt")} detail={new Date(serverTime(opened.createdAt)).toLocaleDateString(localeOf(i18n.language))} chevron={false} />
            </SheetList>
            <View className="px-4">
              <Button variant="danger" size="lg" icon={LogOut} label={t("mApp:profile.security.signOutDevice")} loading={revokeOne.isPending} onPress={() => revokeOne.mutate(opened.id)} />
            </View>
          </View>
        ) : null}
      </Sheet>
    </>
  );
}

// --- sheets --------------------------------------------------------------------------------------------------

/** A sheet body that scrolls above the keyboard, as the profile's edit sheet. */
function SheetBody({ children }: { children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView behavior="padding">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ChangePasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation(["profile", "auth"]);
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [currentError, setCurrentError] = useState<string>();
  const [nextError, setNextError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setCurrentError(undefined);
    setNextError(undefined);
    setFormError(undefined);
    if (!current) return setCurrentError(t("security.wrongCurrent"));
    if (next.length < 8 || next.length > 128) return setNextError(t("auth:errors.LENGTH"));
    setBusy(true);
    try {
      await AuthApi.changePassword({ currentPassword: current, newPassword: next });
      void queryClient.invalidateQueries({ queryKey: sessionsKey });
      setCurrent("");
      setNext("");
      onClose();
      Alert.alert(t("security.changed"));
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "INVALID_CREDENTIALS") setCurrentError(t("security.wrongCurrent"));
      else if (problem?.code === "WEAK_PASSWORD") setNextError(authMessage(error, problem));
      else setFormError(authMessage(error, problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={t("security.changeTitle")}>
      <SheetBody>
        <PasswordField label={t("security.currentPassword")} value={current} onChangeText={(v) => { setCurrent(v); setCurrentError(undefined); }} error={currentError} returnKeyType="next" submitBehavior="submit" editable={!busy} />
        <View className="gap-2.5">
          <PasswordField fresh label={t("security.newPassword")} value={next} onChangeText={(v) => { setNext(v); setNextError(undefined); }} error={nextError} returnKeyType="go" onSubmitEditing={() => void submit()} editable={!busy} />
          <PasswordStrength password={next} />
        </View>
        {formError ? <FormError>{formError}</FormError> : null}
        <Button variant="tactile" size="lg" label={t("security.changeSubmit")} loading={busy} onPress={() => void submit()} />
      </SheetBody>
    </Sheet>
  );
}

/**
 * "Đặt mật khẩu" for a Google-only account, through the forgot-password code: it mails the code, then the code and the
 * new password sign in again. That answer is the new session of this phone, so it replaces the current one.
 */
function SetPasswordSheet({ open, email, onClose }: { open: boolean; email: string; onClose: () => void }) {
  const { t, i18n } = useTranslation("auth");
  const { t: tp } = useTranslation("profile");
  const queryClient = useQueryClient();
  const locale = i18n.language === "en" ? "en" : "vi";
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<string>();
  const [codeError, setCodeError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [left, startCountdown] = useCountdown(0);

  async function send(again = false) {
    setBusy(true);
    setFormError(undefined);
    try {
      const result = again ? await AuthApi.resendCode({ email, purpose: "RESET_PASSWORD", locale }) : await AuthApi.forgotPassword({ email, locale });
      startCountdown(result.resendAfterSeconds);
      setSent(true);
      setCode("");
      setAttempt((n) => n + 1);
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "RESEND_TOO_SOON") startCountdown(problem.retryAfterSeconds ?? 60);
      setFormError(authMessage(error, problem));
    } finally {
      setBusy(false);
    }
  }

  async function finish(tokens: Parameters<typeof startSession>[0]) {
    await startSession(tokens);
    void queryClient.invalidateQueries({ queryKey: rootKeys.auth });
    setCode("");
    setPassword("");
    setSent(false);
    setChallenge(undefined);
    onClose();
  }

  async function submit() {
    if (busy) return;
    setCodeError(undefined);
    setPasswordError(undefined);
    setFormError(undefined);
    if (code.length !== 6) return setCodeError(t("errors.required"));
    if (password.length < 8 || password.length > 128) return setPasswordError(t("errors.LENGTH"));
    setBusy(true);
    try {
      const answer = await AuthApi.resetPassword({ ...mobileDevice(), email, code, newPassword: password });
      if (answer.status === "AUTHENTICATED") await finish(answer);
      else {
        // two-step verification is on: the same code screen asks for it before the session opens
        setChallenge(answer.challengeToken);
        setCode("");
        setAttempt((n) => n + 1);
      }
    } catch (error) {
      const problem = authProblem(error);
      const message = authMessage(error, problem);
      if (problem?.code === "WEAK_PASSWORD") setPasswordError(message);
      else if (problem?.code === "CODE_INVALID" || problem?.code === "CODE_EXPIRED") setCodeError(message);
      else setFormError(message);
      if (problem?.code === "CODE_INVALID") {
        setCode("");
        setAttempt((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitMfa(value: string) {
    if (busy || !challenge) return;
    setBusy(true);
    setFormError(undefined);
    try {
      await finish(await AuthApi.loginMfa({ challengeToken: challenge, code: value }));
    } catch (error) {
      setFormError(authMessage(error));
      setCode("");
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={tp("security.passwordSet")}>
      <SheetBody>
        {challenge ? (
          <>
            <Text className="font-sans text-sm text-fg-muted">{t("mfa.sub")}</Text>
            <CodeField key={attempt} value={code} onChange={setCode} onComplete={(v) => void submitMfa(v)} error={!!formError} disabled={busy} label={t("mfa.groupLabel")} />
          </>
        ) : !sent ? (
          <>
            <Text className="font-sans text-sm text-fg-muted">{t("forgot.setSub", { email }).replace(/<\/?b>/g, "")}</Text>
            <Button variant="tactile" size="lg" label={t("forgot.send")} loading={busy} onPress={() => void send()} />
          </>
        ) : (
          <>
            <Text className="font-sans text-sm text-fg-muted">{t("forgot.setSub", { email }).replace(/<\/?b>/g, "")}</Text>
            <View className="gap-1.5">
              <Text className="font-sans-semibold text-sm">{t("forgot.code")}</Text>
              <CodeField key={attempt} value={code} onChange={(v) => { setCode(v); setCodeError(undefined); }} error={!!codeError} disabled={busy} label={t("verify.groupLabel")} />
              {codeError ? <Text accessibilityRole="alert" className="font-sans-semibold text-sm text-bad-strong">{codeError}</Text> : null}
            </View>
            <View className="gap-2.5">
              <PasswordField fresh label={t("common.newPassword")} value={password} onChangeText={(v) => { setPassword(v); setPasswordError(undefined); }} error={passwordError} returnKeyType="go" onSubmitEditing={() => void submit()} editable={!busy} />
              <PasswordStrength password={password} />
            </View>
            <Button variant="tactile" size="lg" label={t("forgot.set")} loading={busy} onPress={() => void submit()} />
            <Button variant="ghost" label={left > 0 ? t("verify.resendIn", { count: left }) : t("verify.resend")} disabled={left > 0 || busy} onPress={() => void send(true)} />
          </>
        )}
        {formError ? <FormError>{formError}</FormError> : null}
      </SheetBody>
    </Sheet>
  );
}

function TotpOnSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation("profile");
  const queryClient = useQueryClient();
  return (
    <Sheet open={open} onClose={onClose} title={t("security.totpEnableTitle")}>
      <SheetBody>
        <TotpEnroll
          onDone={() => {
            void queryClient.invalidateQueries({ queryKey: rootKeys.auth });
            onClose();
          }}
        />
      </SheetBody>
    </Sheet>
  );
}

function TotpOffSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation("profile");
  const { t: ta } = useTranslation("auth");
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError(undefined);
    try {
      await AuthApi.disableTotp(value);
      void queryClient.invalidateQueries({ queryKey: rootKeys.auth });
      setCode("");
      onClose();
    } catch (e) {
      setError(authMessage(e));
      setCode("");
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={t("security.totpDisableTitle")}>
      <SheetBody>
        <Text className="font-sans text-sm text-fg-muted">{t("security.totpDisableText")}</Text>
        <CodeField key={attempt} value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void submit(v)} error={!!error} disabled={busy} label={ta("mfa.groupLabel")} />
        {error ? <FormError>{error}</FormError> : null}
        <Button variant="danger" size="lg" label={t("security.totpDisableSubmit")} loading={busy} disabled={code.length !== 6} onPress={() => void submit(code)} />
      </SheetBody>
    </Sheet>
  );
}
