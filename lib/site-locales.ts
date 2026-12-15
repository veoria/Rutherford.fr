export type Locale = 'en' | 'fr' | 'de' | 'it' | 'es' | 'pt';
export type SiteLocale = Locale | 'zh' | 'th';
export const SITE_LOCALES: SiteLocale[] = ['en', 'fr', 'de', 'it', 'es', 'pt', 'zh', 'th'];
export const isSiteLocale = (value: string | null): value is SiteLocale =>
  SITE_LOCALES.some((code) => code === value);

// Some older account and editorial pages only have dictionaries in the original six languages.
export const fallbackLocale = (value: SiteLocale): Locale =>
  value === 'zh' || value === 'th' ? 'en' : value;
