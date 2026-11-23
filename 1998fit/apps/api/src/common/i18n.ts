import { resolveLocale, type Locale } from '@1998fit/core';
import messages from '@1998fit/i18n';
import IntlMessageFormat from 'intl-messageformat';

export function t(locale: Locale, key: string, values?: Record<string, unknown>): string {
  const msg = messages[locale][key] ?? messages.ar[key] ?? messages.en[key] ?? key;
  try {
    // ckb plural rules may be missing in some runtimes; format with 'ar' rules as a safe fallback.
    return new IntlMessageFormat(msg, locale === 'ckb' ? 'ar' : locale).format(values) as string;
  } catch {
    return msg;
  }
}

export const localeFromHeader = (h: string | string[] | undefined): Locale =>
  resolveLocale(Array.isArray(h) ? h[0] : h);
