import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { developmentApiUrl, normalizeBaseUrl, productionApiUrl, readSettings } from './settings';

describe('normalizeBaseUrl', () => {
  it.each([
    'http://example.com',
    'https://user:pass@example.com',
    'https://example.com/api',
    'https://example.com?key=secret',
    'file:///tmp/key',
  ])('rejects unsafe address %s', (url) => {
    // Act
    const normalize = () => normalizeBaseUrl(url);

    // Assert
    expect(normalize).toThrow();
  });

  it.each([
    ['http://localhost:5262/', 'http://localhost:5262'],
    ['https://api.example.com/', 'https://api.example.com'],
  ])('supports %s', (url, expected) => {
    // Act
    const normalized = normalizeBaseUrl(url);

    // Assert
    expect(normalized).toBe(expected);
  });
});

describe('readSettings', () => {
  const stored = new Map<string, string>();

  beforeEach(() => {
    stored.clear();
    vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null });
    vi.stubGlobal('sessionStorage', { getItem: () => null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('uses the production server by default in a built extension', async () => {
    // Arrange
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_URL', '');

    // Act
    const settings = await readSettings();

    // Assert
    expect(settings.baseUrl).toBe(productionApiUrl);
  });

  it('uses the local server by default during development', async () => {
    // Arrange
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_API_URL', '');

    // Act
    const settings = await readSettings();

    // Assert
    expect(settings.baseUrl).toBe(developmentApiUrl);
  });

  it('keeps an address the user saved during development', async () => {
    // Arrange
    vi.stubEnv('DEV', true);
    stored.set('talentscout.connection', JSON.stringify({ baseUrl: 'https://api.example.com' }));

    // Act
    const settings = await readSettings();

    // Assert
    expect(settings.baseUrl).toBe('https://api.example.com');
  });

  it('ignores a previously saved address in a built extension', async () => {
    // Arrange
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_URL', '');
    stored.set('talentscout.connection', JSON.stringify({ baseUrl: 'http://localhost:5262' }));

    // Act
    const settings = await readSettings();

    // Assert
    expect(settings.baseUrl).toBe(productionApiUrl);
  });
});
