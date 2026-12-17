import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui";
import { AuthApi } from "@/shared/api/endpoints/auth-api";
import { useLoginOutcome } from "./flow";
import { googleEnabled, googleIdToken } from "./google";
import { mobileDevice } from "./device";
import { authMessage } from "./messages";

/**
 * "Tiếp tục với Google": the native account sheet, then the ID token to the auth service. Hidden when no client id is
 * configured; a cancel returns silently. `onBusy` and `onError` let the screen around it disable itself and show a failure.
 */
export function GoogleButton({ disabled, onBusy, onError }: { disabled?: boolean; onBusy?: (busy: boolean) => void; onError: (message: string | undefined) => void }) {
  const { t, i18n } = useTranslation("mApp");
  const [busy, setBusy] = useState(false);
  const outcome = useLoginOutcome();
  if (!googleEnabled) return null;

  async function run() {
    setBusy(true);
    onBusy?.(true);
    onError(undefined);
    try {
      const idToken = await googleIdToken();
      if (idToken) await outcome(await AuthApi.signInWithGoogle({ ...mobileDevice(), idToken, locale: i18n.language === "en" ? "en" : "vi" }));
    } catch (error) {
      console.warn("google sign-in failed", error);
      onError(authMessage(error));
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  return <Button variant="secondary" size="lg" icon="logo-google" label={t("signIn.google")} loading={busy} disabled={disabled} onPress={() => void run()} />;
}
