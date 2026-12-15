'use client';

import { createContext, useContext, useEffect, useMemo, useCallback, useState } from 'react';
import { type Locale, type SiteLocale, fallbackLocale, isSiteLocale } from '@/lib/site-locales';
export type { Locale, SiteLocale } from '@/lib/site-locales';

type LanguageContextValue = {
  siteLocale: SiteLocale;
  locale: Locale;
  setLocale: (locale: SiteLocale) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLocale = 'en',
}: {
  children: React.ReactNode;
  initialLocale?: SiteLocale;
}) {
  const [siteLocale, setLocaleState] = useState(initialLocale);

  const setLocale = useCallback((code: SiteLocale) => {
    setLocaleState(code);
    document.documentElement.lang = code;
    try { window.localStorage.setItem('rutherford-locale', code); } catch {}
  }, []);

  useEffect(() => {
    // URL prefixes take priority. Preserve the existing browser preference at the root.
    if (initialLocale !== 'en') {
      setLocale(initialLocale);
      return;
    }
    let stored: string | null = null;
    try { stored = window.localStorage.getItem('rutherford-locale'); } catch {}
    const browser = window.navigator.language.slice(0, 2).toLowerCase();
    setLocale(isSiteLocale(stored) ? stored : isSiteLocale(browser) ? browser : 'en');
  }, [initialLocale, setLocale]);

  const contextValue = useMemo(() => ({
    siteLocale, locale: fallbackLocale(siteLocale), setLocale,
  }), [siteLocale, setLocale]);

  return <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
