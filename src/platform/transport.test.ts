import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeRequest, validateRequest } from './transport';
import { normalizeBaseUrl } from './settings';
import type { Settings } from '../domain/types';
const settings: Settings = {
  mode: 'live',
  baseUrl: 'https://recruiting.example.com',
  apiKey: 'test-only-key',
};
afterEach(() => vi.unstubAllGlobals());
describe('API boundary', () => {
  it.each([
    'https://attacker.example/api/campaigns',
    '//attacker.example/api/campaigns',
    '/api/../health',
    '/api/campaigns/%2e%2e',
    '/api/campaigns/x#fragment',
    '/api/campaigns\\x',
    '/api/integrations/linkedin/profiles/import',
  ])('rejects unapproved route %s', (path) => {
    expect(() => validateRequest({ path })).toThrow();
  });
  it.each([
    '/api/campaigns?page=1&pageSize=100',
    '/api/campaigns/123/candidates',
    '/api/campaigns/123/interview-invitations/approve',
    '/api/enrollments/123/messages',
    '/api/interviews?campaignId=123',
  ])('accepts cabinet route %s', (path) => {
    expect(() => validateRequest({ path })).not.toThrow();
  });
  it('does not send a request without the API key', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect(
      await executeRequest({ ...settings, apiKey: '' }, { path: '/api/campaigns' }),
    ).toMatchObject({ ok: false, status: 401 });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('sends the key only in a header and refuses redirects', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    expect(await executeRequest(settings, { path: '/api/campaigns' })).toEqual({
      ok: true,
      data: [],
    });
    expect(fetcher).toHaveBeenCalledWith(
      'https://recruiting.example.com/api/campaigns',
      expect.objectContaining({
        redirect: 'error',
        credentials: 'omit',
        headers: { 'X-Api-Key': 'test-only-key', Accept: 'application/json' },
      }),
    );
  });
  it('surfaces validation details and does not retry a write', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ errors: { name: ['Name required'] } }), { status: 400 }),
      );
    vi.stubGlobal('fetch', fetcher);
    expect(
      await executeRequest(settings, { path: '/api/campaigns', method: 'POST', body: {} }),
    ).toEqual({ ok: false, status: 400, error: 'Name required' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('explains that a timed-out mutation might already have happened', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')));
    expect(
      await executeRequest(settings, {
        path: '/api/campaigns/123/search',
        method: 'POST',
        body: { limit: 25 },
      }),
    ).toMatchObject({ ok: false, error: expect.stringContaining('Результат операции неизвестен') });
  });
});
describe('connection addresses', () => {
  it.each([
    'http://example.com',
    'https://user:pass@example.com',
    'https://example.com/api',
    'https://example.com?key=secret',
    'file:///tmp/key',
  ])('rejects unsafe address %s', (url) => {
    expect(() => normalizeBaseUrl(url)).toThrow();
  });
  it('supports the local API port', () =>
    expect(normalizeBaseUrl('http://localhost:5262/')).toBe('http://localhost:5262'));
  it('supports remote HTTPS', () =>
    expect(normalizeBaseUrl('https://api.example.com/')).toBe('https://api.example.com'));
});
