import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function ThemeToggle() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'dark');
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="rounded-button bg-[var(--field)] px-4 text-sm"
      aria-label={`${t('settingsTheme')}: ${t(next === 'light' ? 'themeLight' : 'themeDark')}`}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        setTheme(next);
      }}
    >
      {t(theme === 'dark' ? 'themeDark' : 'themeLight')}
    </button>
  );
}
