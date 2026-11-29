import { vi } from 'vitest';
import type { ApiReply, ApiRequest } from '../domain/types';

export const extensionRedirect = (path = '') =>
  'https://' + 'a'.repeat(32) + '.chromiumapp.org/' + path;

export function fakeChrome() {
  const listeners = new Set<
    (changes: Record<string, chrome.storage.StorageChange>, area: string) => void
  >();
  const local: Record<string, unknown> = {};
  const session: Record<string, unknown> = {};
  function area(data: Record<string, unknown>, name: string) {
    return {
      get: vi.fn(async (keys: string | string[]) =>
        Object.fromEntries(
          (Array.isArray(keys) ? keys : [keys])
            .filter((key) => key in data)
            .map((key) => [key, data[key]]),
        ),
      ),
      set: vi.fn(async (values: Record<string, unknown>) => {
        const changes: Record<string, chrome.storage.StorageChange> = {};
        for (const [key, value] of Object.entries(values)) {
          changes[key] = { oldValue: data[key], newValue: structuredClone(value) };
          data[key] = structuredClone(value);
        }
        queueMicrotask(() => listeners.forEach((listener) => listener(changes, name)));
      }),
      remove: vi.fn(async (key: string) => {
        delete data[key];
      }),
    };
  }
  const api = {
    runtime: {
      id: 'extension-test',
      sendMessage: vi.fn<(message: { type: string; request: ApiRequest }) => Promise<ApiReply>>(
        async ({ request }) => ({
          ok: true,
          data:
            request.path === '/api/connections'
              ? { connections: [], linkedInAvailable: true, calendlyAvailable: true }
              : { configured: true, provider: 'Unipile', webhookUrlConfigured: true },
        }),
      ),
    },
    identity: {
      getRedirectURL: vi.fn((_path?: string) => extensionRedirect('connections-complete')),
      launchWebAuthFlow: vi.fn(
        async (_details: { url: string; interactive?: boolean }) =>
          extensionRedirect('connections-complete') + '?state=test-flow&status=connected',
      ),
    },
    permissions: { request: vi.fn(async () => true) },
    storage: {
      local: area(local, 'local'),
      session: area(session, 'session'),
      onChanged: {
        addListener: (
          listener: (changes: Record<string, chrome.storage.StorageChange>, area: string) => void,
        ) => listeners.add(listener),
        removeListener: (
          listener: (changes: Record<string, chrome.storage.StorageChange>, area: string) => void,
        ) => listeners.delete(listener),
      },
    },
  };
  vi.stubGlobal('chrome', api);
  return { api, local, session };
}
