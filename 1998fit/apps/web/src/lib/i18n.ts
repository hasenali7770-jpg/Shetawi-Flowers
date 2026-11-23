import { isRtl, LOCALES, type Locale } from '@1998fit/core';
import i18n from 'i18next';
import { icuFormat } from './icu';
import { initReactI18next } from 'react-i18next';
import ar from '../locales/ar.json';
import ckb from '../locales/ckb.json';
import en from '../locales/en.json';

const STORAGE_KEY = '1998fit.locale';

export function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && (LOCALES as readonly string[]).includes(saved)) return saved as Locale;
  } catch {
    /* storage unavailable — fall through */
  }
  return 'ar';
}

/** Section 10: ckb falls back to ar (never to a key name); en falls back to ar too. */
void i18n
  .use(icuFormat)
  .use(initReactI18next)
  .init({
    resources: { ar: { translation: ar }, en: { translation: en }, ckb: { translation: ckb } },
    lng: initialLocale(),
    fallbackLng: { ckb: ['ar'], en: ['ar'], default: ['ar'] },
    supportedLngs: [...LOCALES],
    interpolation: { escapeValue: false },
    returnNull: false,
  });

/** Applies lang/dir on <html> so CSS logical properties mirror the whole UI instantly. */
export function applyLocale(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = isRtl(locale) ? 'rtl' : 'ltr';
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
}

export async function setLocale(locale: Locale) {
  await i18n.changeLanguage(locale);
  applyLocale(locale);
}

applyLocale(i18n.language as Locale);
export default i18n;
