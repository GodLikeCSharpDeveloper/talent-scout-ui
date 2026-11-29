// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { initializePreferences, resolveTheme, setPreferences } from './store';
import { i18n, t, currentLocale } from '../i18n';
import { fakeChrome } from '../test/chrome';

function stubDeviceTheme(dark: boolean) {
  let listener: (() => void) | undefined;
  const media = {
    matches: dark,
    addEventListener: vi.fn((_name: string, callback: () => void) => {
      listener = callback;
    }),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => media),
  );
  return {
    switchTo(nextDark: boolean) {
      media.matches = nextDark;
      listener!();
    },
  };
}

const appliedTheme = () => document.documentElement.dataset.theme;

async function initialize({ deviceDark = true } = {}) {
  const browser = fakeChrome();
  const device = stubDeviceTheme(deviceDark);
  await initializePreferences();
  return { ...browser, device };
}

describe('initializePreferences', () => {
  it('defaults to English', async () => {
    // Arrange
    await i18n.changeLanguage('ru');

    // Act
    await initialize();

    // Assert
    expect(i18n.language).toBe('en');
  });

  it('follows the device theme by default', async () => {
    // Act
    await initialize({ deviceDark: true });

    // Assert
    expect(appliedTheme()).toBe('dark');
  });

  it('follows device theme changes until a manual theme is chosen', async () => {
    // Arrange
    const { device } = await initialize({ deviceDark: true });

    // Act
    device.switchTo(false);

    // Assert
    expect(appliedTheme()).toBe('light');
  });
});

describe('setPreferences', () => {
  it('applies and persists a manual theme and language', async () => {
    // Arrange
    const { local } = await initialize({ deviceDark: false });

    // Act
    await setPreferences({ theme: 'dark', language: 'ru' });

    // Assert
    expect(appliedTheme()).toBe('dark');
    expect(document.documentElement.lang).toBe('ru');
    expect(local.preferences).toEqual({ theme: 'dark', language: 'ru' });
  });

  it('ignores device theme changes after a manual theme is chosen', async () => {
    // Arrange
    const { device } = await initialize({ deviceDark: true });
    await setPreferences({ theme: 'dark' });

    // Act
    device.switchTo(false);

    // Assert
    expect(appliedTheme()).toBe('dark');
  });

  it('translates texts, locale and interpolated values into the chosen language', async () => {
    // Arrange
    await initialize();

    // Act
    await setPreferences({ language: 'ru' });

    // Assert
    expect(t('Candidates')).toBe('Кандидаты');
    expect(currentLocale()).toBe('ru-RU');
    expect(t('Select {{v0}}', { v0: '<user>' })).toBe('Выбрать <user>');
  });
});

describe('resolveTheme', () => {
  it.each([
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['system', true, 'dark'],
    ['system', false, 'light'],
  ] as const)('resolves %s with a dark device %s to %s', (theme, deviceDark, expected) => {
    // Act
    const resolved = resolveTheme(theme, deviceDark);

    // Assert
    expect(resolved).toBe(expected);
  });
});
