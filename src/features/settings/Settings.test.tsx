// @vitest-environment jsdom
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
function setup() {
  const browser = fakeChrome();
  const fetcher = vi.fn(
    async () =>
      new Response(
        JSON.stringify({ configured: true, provider: 'Unipile', webhookUrlConfigured: true }),
        { status: 200 },
      ),
  );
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
      <AppProvider initial={{ mode: 'demo', baseUrl: 'http://localhost:5262', apiKey: '' }}>
        <MemoryRouter initialEntries={['/settings']}>
          <App />
        </MemoryRouter>
      </AppProvider>
    </QueryClientProvider>,
  );
  return { ...browser, fetcher };
}
describe('connect to real API', () => {
  it('requests permission, verifies the key, persists one session and leaves demo mode', async () => {
    const { api, local, session, fetcher } = setup();
    await userEvent.type(screen.getByLabelText('TalentScout API key'), 'a'.repeat(32));
    await userEvent.click(screen.getByRole('button', { name: 'Connect server' }));
    await screen.findByText('Connected to TalentScout API. Demo mode is off.');
    expect(api.permissions.request).toHaveBeenCalledWith({ origins: ['http://localhost:5262/*'] });
    expect(fetcher).toHaveBeenCalledOnce();
    expect(screen.queryByText(/sample data, no API requests/)).toBeNull();
    expect(local.connection).toEqual({ mode: 'live', baseUrl: 'http://localhost:5262' });
    expect(session.connection).toEqual({
      mode: 'live',
      baseUrl: 'http://localhost:5262',
      apiKey: 'a'.repeat(32),
    });
  });
  it('keeps demo active and shows an error when authentication fails', async () => {
    const { local, session, fetcher } = setup();
    fetcher.mockImplementation(async () => new Response('{}', { status: 401 }));
    await userEvent.type(screen.getByLabelText('TalentScout API key'), 'a'.repeat(32));
    await userEvent.click(screen.getByRole('button', { name: 'Connect server' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('alert').textContent).toContain('API key rejected');
    expect(local.connection).toBeUndefined();
    expect(session.connection).toBeUndefined();
    expect(screen.getByText(/sample data, no API requests/)).toBeTruthy();
  });
  it('reports denied host permission and does not contact the server', async () => {
    const { api, fetcher } = setup();
    api.permissions.request.mockResolvedValue(false);
    await userEvent.type(screen.getByLabelText('TalentScout API key'), 'a'.repeat(32));
    await userEvent.click(screen.getByRole('button', { name: 'Connect server' }));
    await screen.findByText(
      'Server access was denied. Allow access to your API address and try again.',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('shows address errors instead of silently blocking form submission', async () => {
    setup();
    const address = screen.getByLabelText('API address');
    await userEvent.clear(address);
    await userEvent.type(address, 'localhost');
    await userEvent.click(screen.getByRole('button', { name: 'Connect server' }));
    await screen.findByText('Enter a complete API address, for example http://localhost:5262.');
  });
  it('switches all route and navigation labels without a page reload', async () => {
    const { local } = setup();
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Interface language' }),
      'uk',
    );
    await screen.findByRole('heading', { name: 'Налаштування', level: 1 });
    expect(screen.getByRole('link', { name: 'Кандидати' })).toBeTruthy();
    await waitFor(() => expect(local.preferences).toMatchObject({ language: 'uk' }));
  });
});
