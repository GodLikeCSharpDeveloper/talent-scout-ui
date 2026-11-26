import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { dictionaries } from './catalog';

export const i18n = i18next.createInstance();
void i18n.use(initReactI18next).init({
  resources: Object.fromEntries(
    Object.entries(dictionaries).map(([language, translation]) => [language, { translation }]),
  ),
  lng: 'en',
  fallbackLng: 'en',
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  initAsync: false,
  react: { useSuspense: false },
});
export function t(key: string, values?: Record<string, unknown>): string {
  return String(i18n.t(key, values ?? {}));
}
export function currentLocale() {
  const locales: Record<string, string> = { en: 'en-GB', uk: 'uk-UA', ru: 'ru-RU' };
  return locales[i18n.resolvedLanguage ?? 'en'] ?? 'en-GB';
}
