import { describe, expect, it, vi } from 'vitest';
import { executeRequest, validateRequest } from './transport';
import { jsonResponse, stubFetch } from '../test/http';
import type { Settings } from '../domain/types';

const settings: Settings = {
  mode: 'live',
  baseUrl: 'https://recruiting.example.com',
  apiKey: 'test-only-key',
};

describe('validateRequest', () => {
  it.each([
    'https://attacker.example/api/campaigns',
    '//attacker.example/api/campaigns',
    '/api/../health',
    '/api/campaigns/%2e%2e',
    '/api/campaigns/x#fragment',
    '/api/campaigns\\x',
    '/api/integrations/linkedin/profiles/import',
    '/api/admin/users/123/role',
  ])('rejects unapproved route %s', (path) => {
    // Act
    const validate = () => validateRequest({ path });

    // Assert
    expect(validate).toThrow();
  });

  it.each([
    '/api/campaigns?page=1&pageSize=100',
    '/api/campaigns/123/candidates',
    '/api/campaigns/123/interview-invitations/approve',
    '/api/enrollments/123/messages',
    '/api/interviews?campaignId=123',
    '/api/admin/login',
    '/api/admin/users',
    '/api/admin/users/123/access',
    '/api/admin/connections/123/disconnect',
    '/api/admin/actions?pageSize=100',
  ])('accepts cabinet route %s', (path) => {
    // Act
    const validate = () => validateRequest({ path });

    // Assert
    expect(validate).not.toThrow();
  });
});

describe('executeRequest', () => {
  it('does not send a request without the API key', async () => {
    // Arrange
    const { fetcher } = stubFetch(() => jsonResponse([]));

    // Act
    const reply = await executeRequest({ ...settings, apiKey: '' }, { path: '/api/campaigns' });

    // Assert
    expect(reply).toMatchObject({ ok: false, status: 401 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('sends the key only in a header and refuses redirects', async () => {
    // Arrange
    const { fetcher } = stubFetch(() => jsonResponse([]));

    // Act
    const reply = await executeRequest(settings, { path: '/api/campaigns' });

    // Assert
    expect(reply).toEqual({ ok: true, data: [] });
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
    // Arrange
    const { fetcher } = stubFetch(() => jsonResponse({ errors: { name: ['Name required'] } }, 400));

    // Act
    const reply = await executeRequest(settings, {
      path: '/api/campaigns',
      method: 'POST',
      body: {},
    });

    // Assert
    expect(reply).toEqual({ ok: false, status: 400, error: 'Name required' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('explains that a timed-out mutation might already have happened', async () => {
    // Arrange
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')));

    // Act
    const reply = await executeRequest(settings, {
      path: '/api/campaigns/123/search',
      method: 'POST',
      body: { limit: 25 },
    });

    // Assert
    expect(reply).toMatchObject({
      ok: false,
      error: expect.stringContaining('Результат операции неизвестен'),
    });
  });
});
