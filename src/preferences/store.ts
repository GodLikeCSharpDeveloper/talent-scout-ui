import { useSyncExternalStore } from 'react';
import { isExtension } from '../platform/settings';
import { i18n } from '../i18n';

export type Language = 'en' | 'uk' | 'ru';
export type Theme = 'system' | 'light' | 'dark';
export interface Preferences {
  language: Language;
  theme: Theme;
}
const defaults: Preferences = { language: 'en', theme: 'system' };
let current = defaults;
const listeners = new Set<() => void>();
let media: MediaQueryList | undefined;

export function resolveTheme(theme: Theme, deviceDark: boolean) {
  return theme === 'system' ? (deviceDark ? 'dark' : 'light') : theme;
}
function normalize(raw: Partial<Preferences> | undefined): Preferences {
  return {
    language: raw?.language && ['en', 'uk', 'ru'].includes(raw.language) ? raw.language : 'en',
    theme: raw?.theme && ['system', 'light', 'dark'].includes(raw.theme) ? raw.theme : 'system',
  };
}
function applyTheme() {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = resolveTheme(current.theme, media?.matches ?? false);
  document.documentElement.style.colorScheme = document.documentElement.dataset.theme;
}
async function apply(raw: Partial<Preferences> | undefined) {
  current = normalize(raw);
  await i18n.changeLanguage(current.language);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current.language;
    document.title = 'TalentScout';
  }
  applyTheme();
  listeners.forEach((listener) => listener());
}
export async function initializePreferences() {
  if (typeof window.matchMedia === 'function') {
    media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', applyTheme);
  }
  if (isExtension()) {
    const storage = await chrome.storage.local.get('preferences');
    await apply(storage.preferences as Partial<Preferences> | undefined);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.preferences)
        void apply(changes.preferences.newValue as Preferences);
    });
  } else {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem('talentscout.preferences') ?? 'null');
    } catch {
      /* defaults */
    }
    await apply(saved ?? undefined);
    window.addEventListener('storage', (event) => {
      if (event.key === 'talentscout.preferences') {
        try {
          void apply(JSON.parse(event.newValue ?? 'null') ?? undefined);
        } catch {
          /* ignore invalid settings */
        }
      }
    });
  }
}
export async function setPreferences(patch: Partial<Preferences>) {
  const next = normalize({ ...current, ...patch });
  if (isExtension()) await chrome.storage.local.set({ preferences: next });
  else localStorage.setItem('talentscout.preferences', JSON.stringify(next));
  await apply(next);
}
export function usePreferences() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
