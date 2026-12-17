import i18n from "@/shared/i18n";

const isEn = () => i18n.language === "en";

/** Thousands separators by hand: the same text on every JS engine, whatever Intl it ships. */
export function formatNumber(value: number) {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, isEn() ? "," : ".");
}

/** Prices are VND. */
export function formatVnd(value: number) {
  return isEn() ? `${formatNumber(value)}₫` : `${formatNumber(value)}đ`;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** dd/MM/yyyy in vi, MM/dd/yyyy in en; empty without a valid date. */
export function formatDate(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const day = pad(d.getDate());
  const month = pad(d.getMonth() + 1);
  return isEn() ? `${month}/${day}/${d.getFullYear()}` : `${day}/${month}/${d.getFullYear()}`;
}

export function formatDateTime(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${formatDate(value)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The short order number shown to people; the full id stays in the route. */
export function orderNumber(id: string) {
  return `OD-${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;
}
