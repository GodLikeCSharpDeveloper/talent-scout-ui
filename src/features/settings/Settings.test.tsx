import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../../app/context';
import { App } from '../../app/App';
import { i18n } from '../../i18n';
import { fakeChrome } from '../../test/chrome';

const clients: QueryClient[] = [];
beforeEach(async () => {
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
  vi.unstubAllGlobals();
});

const redirect = (path: string) => 'https://' + 'a'.repeat(32) + '.chromiumapp.org/' + path;
const code = 'c'.repeat(43);
const signedIn = redirect('signin-complete') + '?state=sign-in-flow&status=signed-in&code=' + code;
type Call = { url: string; body?: Record<string, string> };

function setup({ mode = 'live', path = '/', linkedInConnected = true } = {} as {
  mode?: 'live' | 'demo';
  path?: string;
  linkedInConnected?: boolean;
}) {
  const browser = fakeChrome();
  browser.api.identity.getRedirectURL.mockImplementation((p?: string) => redirect(p ?? ''));
  const launch = browser.api.identity.launchWebAuthFlow as unknown as ReturnType<
    typeof vi.fn<(options: { url: string }) => Promise<string>>
  >;
  launch.mockImplementation(async (options) =>
    options.url.startsWith('https://account.unipile.com')
      ? redirect('connections-complete') + '?state=unipile-flow&status=connected'
      : signedIn,
  );
  const calls: Call[] = [];
  const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200 });
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(init.body as string) : undefined });
    if (url.endsWith('/api/auth/linkedin/start'))
      return json({ url: 'https://www.linkedin.com/oauth/v2/authorization?x=1', flowState: 'sign-in-flow' });
    if (url.endsWith('/api/auth/session/exchange'))
      return json({
        sessionToken: 't'.repeat(43),
        user: { id: 'user-1', name: 'Recruiter', email: null },
        linkedInConnected,
      });
    if (url.endsWith('/api/connections'))
      return json({
        linkedInAvailable: true,
        calendlyAvailable: true,
        connections: linkedInConnected
          ? [{ id: 'c1', provider: 'LinkedIn', externalId: 'acc', name: 'Recruiter', status: 'Connected' }]
          : [],
      });
    if (url.endsWith('/api/connections/LinkedIn/connect'))
      return json({ url: 'https://account.unipile.com/login', flowState: 'unipile-flow' });
    return new Response('{}', { status: 404 });
  });
  vi.stubGlobal('fetch', fetcher);
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchInterval: false },
      mutations: { retry: false },
    },
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <AppProvider initial={{ mode, baseUrl: 'http://localhost:5262', apiKey: '' }}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AppProvider>
    </QueryClientProvider>,
  );
  return { ...browser, fetcher, calls };
}
const signIn = () => userEvent.click(screen.getByRole('button', { name: 'Sign in with LinkedIn' }));

describe('sign in with LinkedIn', () => {
  it('requests permission, completes PKCE sign-in and persists the session', async () => {
    const { api, local, session, calls } = setup();
    await signIn();
    await screen.findByText('Signed in to TalentScout.');
    expect(api.permissions.request).toHaveBeenCalledWith({ origins: ['http://localhost:5262/*'] });
    const start = calls.find((c) => c.url.endsWith('/api/auth/linkedin/start'))!;
    expect(start.body?.returnUrl).toBe(redirect('signin-complete'));
    expect(start.body?.proofChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: 'https://www.linkedin.com/oauth/v2/authorization?x=1',
      interactive: true,
    });
    const exchange = calls.find((c) => c.url.endsWith('/api/auth/session/exchange'))!;
    expect(exchange.body?.code).toBe(code);
    expect(exchange.body?.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(local.authentication).toEqual({
      baseUrl: 'http://localhost:5262',
      sessionToken: 't'.repeat(43),
      user: { id: 'user-1', name: 'Recruiter', email: null },
    });
    expect(session.apiKey).toBeUndefined();
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('navigation', { name: 'Main navigation' })).toBeTruthy();
  });
  it('opens Unipile right after sign-in when no LinkedIn account is connected', async () => {
    const { api } = setup({ linkedInConnected: false });
    await signIn();
    await waitFor(() =>
      expect(api.identity.launchWebAuthFlow).toHaveBeenLastCalledWith({
        url: 'https://account.unipile.com/login',
        interactive: true,
      }),
    );
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledTimes(2);
  });
  it('shows an error and stores nothing when LinkedIn sign-in is cancelled', async () => {
    const { api, local } = setup();
    api.identity.launchWebAuthFlow.mockImplementation(
      async () => redirect('signin-complete') + '?state=sign-in-flow&status=error',
    );
    await signIn();
    expect((await screen.findByRole('alert')).textContent).toContain('Sign-in was not completed.');
    expect(local.authentication).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Sign in with LinkedIn' })).toBeTruthy();
  });
  it('rejects a response with a foreign state', async () => {
    const { api, local, calls } = setup();
    api.identity.launchWebAuthFlow.mockImplementation(async () =>
      signedIn.replace('state=sign-in-flow', 'state=other'),
    );
    await signIn();
    expect((await screen.findByRole('alert')).textContent).toContain('Invalid sign-in response.');
    expect(local.authentication).toBeUndefined();
    expect(calls.some((c) => c.url.endsWith('/api/auth/session/exchange'))).toBe(false);
  });
  it('reports denied host permission and does not contact the server', async () => {
    const { api, fetcher } = setup();
    api.permissions.request.mockResolvedValue(false);
    await signIn();
    await screen.findByText('Server access was denied. Allow access to your API address and try again.');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('shows address errors instead of silently blocking form submission', async () => {
    const { fetcher } = setup();
    const address = screen.getByLabelText('API address');
    await userEvent.clear(address);
    await userEvent.type(address, 'localhost');
    await signIn();
    await screen.findByText('Enter a complete API address, for example http://localhost:5262.');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('leaves demo mode for the sign-in page from settings', async () => {
    setup({ mode: 'demo', path: '/settings' });
    expect(screen.getByText(/sample data, no API requests/)).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Sign in with LinkedIn' }).at(-1)!);
    await screen.findByLabelText('API address');
    expect(screen.queryByText(/sample data, no API requests/)).toBeNull();
  });
  it('switches all route and navigation labels without a page reload', async () => {
    const { local } = setup({ mode: 'demo', path: '/settings' });
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Interface language' }),
      'uk',
    );
    await screen.findByRole('heading', { name: 'Налаштування', level: 1 });
    expect(screen.getByRole('link', { name: 'Кандидати' })).toBeTruthy();
    await waitFor(() => expect(local.preferences).toMatchObject({ language: 'uk' }));
  });
});
