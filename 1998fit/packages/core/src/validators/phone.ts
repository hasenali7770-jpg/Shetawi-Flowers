import { toWesternDigits } from '../text/digits';

/**
 * Normalise an Iraqi mobile number to E.164 (+9647XXXXXXXXX).
 * Accepts 07XXXXXXXXX, 7XXXXXXXXX, +964…, 00964…, with spaces/dashes and Arabic-Indic digits.
 * Returns null for anything that is not an Iraqi mobile number.
 */
export function normalizeIraqiPhone(raw: string): string | null {
  const s = toWesternDigits(raw ?? '').replace(/[\s\-().]/g, '');
  let national: string;
  if (/^\+964\d+$/.test(s)) national = s.slice(4);
  else if (/^00964\d+$/.test(s)) national = s.slice(5);
  else if (/^0\d+$/.test(s)) national = s.slice(1);
  else if (/^\d+$/.test(s)) national = s;
  else return null;
  if (national.startsWith('0')) national = national.slice(1);
  return /^7\d{9}$/.test(national) ? `+964${national}` : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function normalizeEmail(raw: string): string | null {
  const e = (raw ?? '').trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : null;
}
