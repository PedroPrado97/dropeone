import { locale, t as tr } from "./i18n";
const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
/** Monday of the week containing d, as YYYY-MM-DD (local time). */
export const weekStart = (d = new Date()) => { const x = new Date(d); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return ymd(x); };
/** Next occurrence of an event; yearly events (birthdays) roll forward to this or next year. */
export function nextOccurrence(iso: string, yearly: boolean, now = new Date()): Date {
  const d = new Date(iso);
  if (!yearly) return d;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const x = new Date(d); x.setFullYear(now.getFullYear());
  if (x < today) x.setFullYear(now.getFullYear() + 1);
  return x;
}
export const timeLabel = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function dayLabel(d: Date, now = new Date()) {
  const a = ymd(d), t = ymd(now);
  if (a === t) return tr("Hoje");
  if (a === ymd(addDays(now, 1))) return tr("Amanhã");
  return d.toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" });
}
