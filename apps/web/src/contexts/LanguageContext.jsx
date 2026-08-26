import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import translations, { LANGS } from '@/i18n/translations';

const LanguageContext = createContext(null);
const STORAGE_KEY = 'shetawi-lang';

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    if (typeof window === 'undefined') return 'ar';
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && translations[saved] ? saved : 'ar';
  });

  const setLang = useCallback((code) => {
    if (!translations[code]) return;
    setLangState(code);
    localStorage.setItem(STORAGE_KEY, code);
  }, []);

  const t = useMemo(() => translations[lang], [lang]);

  useEffect(() => {
    const dir = t.dir;
    document.documentElement.setAttribute('dir', dir);
    document.documentElement.setAttribute('lang', t.locale);
  }, [t]);

  const value = useMemo(
    () => ({ lang, setLang, t, langs: LANGS, isRtl: t.dir === 'rtl' }),
    [lang, setLang, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
