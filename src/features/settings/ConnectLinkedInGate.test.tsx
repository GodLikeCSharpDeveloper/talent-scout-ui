import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../../app/context';
import { App } from '../../app/App';
import { fakeChrome } from '../../test/chrome';
import { i18n } from '../../i18n';
import type { ApiRequest } from '../../domain/types';

let client: QueryClient;
beforeEach(async () => {
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

it('blocks the workspace after sign-in until LinkedIn is connected through Unipile', async () => {
  const browser = fakeChrome();
  let connected = false;
  browser.api.runtime.sendMessage.mockImplementation(async ({ request }: { request: ApiRequest }) =>
    request.path === '/api/auth/me'
      ? { ok: true, data: { id: 'user-1', name: 'Recruiter', linkedInConnected: connected } }
      : connected
        ? { ok: true, data: [] }
        : { ok: false, status: 403, error: 'Connect LinkedIn to continue.' },
  );
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith('/api/connections'))
      return new Response(JSON.stringify({ connections: [], linkedInAvailable: true, calendlyAvailable: true }), { status: 200 });
    connected = true;
    return new Response(JSON.stringify({ url: 'https://account.unipile.com/login', flowState: 'test-flow' }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetcher);
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AppProvider initial={{ mode: 'live', baseUrl: 'https://api.example', apiKey: '', sessionToken: 's'.repeat(43), user: { id: 'user-1', name: 'Recruiter' } }}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </AppProvider>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { name: 'Connect LinkedIn to continue' });
  expect(screen.queryByRole('navigation', { name: 'Main navigation' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Connect LinkedIn' }));
  expect(browser.api.identity.launchWebAuthFlow).toHaveBeenCalledWith({ url: 'https://account.unipile.com/login', interactive: true });
  expect(await screen.findByRole('navigation', { name: 'Main navigation' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Connect LinkedIn to continue' })).toBeNull();
});
