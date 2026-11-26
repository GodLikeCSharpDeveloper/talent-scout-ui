// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initializePreferences, resolveTheme, setPreferences } from './store';
import { i18n, t, currentLocale } from '../i18n';
import { fakeChrome } from '../test/chrome';
afterEach(() => vi.unstubAllGlobals());
describe('language and device theme', () => {
  it('defaults to English and follows device changes until a manual theme is chosen', async () => {
    const { local } = fakeChrome();
    let change: (() => void) | undefined;
    const media = {
      matches: true,
      addEventListener: vi.fn((_name: string, listener: () => void) => {
        change = listener;
      }),
    };
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => media),
    );
    await initializePreferences();
    expect(i18n.language).toBe('en');
    expect(document.documentElement.dataset.theme).toBe('dark');
    media.matches = false;
    change!();
    expect(document.documentElement.dataset.theme).toBe('light');
    await setPreferences({ theme: 'dark', language: 'ru' });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.lang).toBe('ru');
    expect(local.preferences).toEqual({ theme: 'dark', language: 'ru' });
    media.matches = false;
    change!();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(t('Candidates')).toBe('Кандидаты');
    expect(currentLocale()).toBe('ru-RU');
    expect(t('Select {{v0}}', { v0: '<user>' })).toBe('Выбрать <user>');
  });
  it('uses explicit themes regardless of the device', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});
