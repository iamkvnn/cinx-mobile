import type { TFunction } from "i18next";
import { localeOf } from "@/shared/i18n";

const ZONED = /(?:Z|[+-]\d{2}:?\d{2})$/i;

/** Epoch millis of a backend timestamp; the services send zone-less UTC, which Date.parse would read as local. */
export function serverTime(value: string | null | undefined): number {
  if (!value) return NaN;
  const text = value.trim().replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  if (!text.includes("T") || ZONED.test(text)) return Date.parse(text);
  return Date.parse(`${text}Z`);
}

/** "5 phút trước" under a week, then the date (cinx-web docs/ux-writing.md, Time). */
export function agoLabel(t: TFunction, language: string, iso?: string) {
  const at = serverTime(iso);
  if (Number.isNaN(at)) return "";
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (minutes < 1) return t("common:notifications.ago.now");
  if (minutes < 60) return t("common:notifications.ago.minutes", { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("common:notifications.ago.hours", { n: hours });
  const days = Math.round(hours / 24);
  if (days < 7) return t("common:notifications.ago.days", { n: days });
  return new Date(at).toLocaleDateString(localeOf(language));
}
