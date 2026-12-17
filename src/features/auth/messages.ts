import { isAxiosError } from "axios";
import { authProblem, type AuthProblem } from "@/shared/api/endpoints/auth-api";
import i18n, { localeOf } from "@/shared/i18n";

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "45 giây", "2 phút", "1 giờ": the wait a lock or a resend limit tells. */
export function waitText(seconds: number) {
  if (seconds < 60) return i18n.t("auth:common.seconds", { count: Math.max(1, Math.ceil(seconds)) });
  if (seconds < 3600) return i18n.t("auth:common.minutes", { count: Math.ceil(seconds / 60) });
  return i18n.t("auth:common.hours", { count: Math.ceil(seconds / 3600) });
}

/** A failure turned into one message in the app's voice, whichever contract code it carries. */
export function authMessage(error: unknown, problem: AuthProblem | undefined = authProblem(error)): string {
  const t = i18n.t.bind(i18n);
  if (!problem) return isAxiosError(error) && !error.response ? t("auth:errors.network") : t("auth:errors.generic");
  switch (problem.code) {
    case "WEAK_PASSWORD":
      return problem.rules.length ? t(`auth:errors.${problem.rules[0]}`) : t("auth:errors.WEAK_PASSWORD");
    case "ACCOUNT_LOCKED_TEMPORARILY":
      return t("auth:errors.ACCOUNT_LOCKED_TEMPORARILY", { wait: waitText(problem.retryAfterSeconds ?? 60) });
    case "RESEND_TOO_SOON":
      return t("auth:errors.RESEND_TOO_SOON", { wait: waitText(problem.retryAfterSeconds ?? 60) });
    case "ACCOUNT_BANNED":
      return problem.banExpiresAt
        ? t("auth:errors.ACCOUNT_BANNED_UNTIL", { date: new Date(problem.banExpiresAt).toLocaleDateString(localeOf(i18n.language)) })
        : t("auth:errors.ACCOUNT_BANNED");
    case "CODE_INVALID":
      if (problem.attemptsLeft === undefined) return t("auth:errors.CODE_INVALID_PLAIN");
      return problem.attemptsLeft > 0 ? t("auth:errors.CODE_INVALID", { count: problem.attemptsLeft }) : t("auth:errors.CODE_INVALID_NONE");
    default: {
      const key = `auth:errors.${problem.code}`;
      if (problem.code && i18n.exists(key)) return t(key);
      return problem.status === 429 ? t("auth:errors.RATE_LIMITED") : t("auth:errors.generic");
    }
  }
}

export type Level = 0 | 1 | 2 | 3 | 4;

/** Length first (NIST SP 800-63B): 8 is the rule, longer is better, mixing character kinds adds a little. */
export function strengthOf(password: string): Level {
  if (password.length < 8) return password ? 1 : 0;
  const kinds = [/[a-zà-ỹ]/, /[A-ZÀ-Ỹ]/, /\d/, /[^\wà-ỹÀ-Ỹ]/].filter((re) => re.test(password)).length;
  if (password.length >= 16 || (password.length >= 12 && kinds >= 3)) return 4;
  if (password.length >= 12 || kinds >= 3) return 3;
  return 2;
}
