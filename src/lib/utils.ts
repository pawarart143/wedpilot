import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

export function money(v: number | string | null | undefined, currency = 'INR') {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(v ?? 0));
}

/** yyyy-mm-dd for the local calendar day (never toISOString, which is UTC). */
export function ymd(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseDate(s?: string | null) {
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function fmtDate(s?: string | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = parseDate(s);
  return d ? d.toLocaleDateString('en-IN', opts) : '';
}
export function daysUntil(s?: string | null) {
  const d = parseDate(s);
  if (!d) return null;
  return Math.round((d.getTime() - parseDate(ymd())!.getTime()) / 86400000);
}
export function countdown(s?: string | null) {
  const n = daysUntil(s);
  if (n == null) return '';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return n > 0 ? `In ${n} days` : `${-n} days ago`;
}
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
