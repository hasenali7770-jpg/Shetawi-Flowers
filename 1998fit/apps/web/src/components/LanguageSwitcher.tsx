import { LOCALES, type Locale } from '@1998fit/core';
import { useTranslation } from 'react-i18next';
import { setLocale } from '../lib/i18n';

const NAME_KEY: Record<Locale, string> = { ar: 'languageArabic', en: 'languageEnglish', ckb: 'languageKurdish' };

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <label className="flex items-center gap-2 text-sm text-[var(--fg-muted)]">
      <span>{t('settingsLanguage')}</span>
      <select
        aria-label={t('settingsLanguage')}
        className="rounded-input bg-[var(--field)] px-3 text-[var(--fg)]"
        value={i18n.language}
        onChange={(e) => void setLocale(e.target.value as Locale)}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {t(NAME_KEY[l])}
          </option>
        ))}
      </select>
    </label>
  );
}
