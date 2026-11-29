import { describe, expect, it } from 'vitest';
import { normalizeBaseUrl } from './settings';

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
