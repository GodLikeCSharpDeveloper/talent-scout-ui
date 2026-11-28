import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConnectionsPanel } from './Connections';
import { AppProvider } from '../../app/context';
import { fakeChrome } from '../../test/chrome';
import { i18n } from '../../i18n';

let client: QueryClient;
beforeEach(async () => {
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup() {
  const chrome = fakeChrome();
  const data = {
    linkedInAvailable: true,
    calendlyAvailable: true,
    connections: [
      {
        id: 'sender-id',
        provider: 'LinkedIn',
        externalId: 'provider-id',
        name: 'Recruiter',
        status: 'Connected',
      },
    ],
  };
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(['connections'], data);
  chrome.api.runtime.sendMessage.mockImplementation(async ({ request }) => ({
    ok: true,
    data: request.path.endsWith('/connect')
      ? { url: 'https://account.unipile.com/connect', flowState: 'test-flow' }
      : data,
  }));
  render(
    <QueryClientProvider client={client}>
      <AppProvider initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'key' }}>
        <ConnectionsPanel />
      </AppProvider>
    </QueryClientProvider>,
  );
  return chrome;
}

it('opens Hosted Auth from the connect button and sends only the reconnect identity to the backend', async () => {
  const { api } = setup();
  await userEvent.click(screen.getByRole('button', { name: 'Connect LinkedIn' }));
  await waitFor(() =>
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: 'https://account.unipile.com/connect',
      interactive: true,
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Connect LinkedIn' }).hasAttribute('disabled')).toBe(
      false,
    ),
  );
  expect(screen.queryByRole('alert')).toBeNull();
  expect(api.runtime.sendMessage).toHaveBeenCalledWith({
    type: 'talentscout:request',
    request: {
      path: '/api/connections/LinkedIn/connect',
      method: 'POST',
      body: { reconnectId: null, returnUrl: api.identity.getRedirectURL('connections-complete') },
    },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Reconnect account: Recruiter' }));
  await waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'talentscout:request',
      request: {
        path: '/api/connections/LinkedIn/connect',
        method: 'POST',
        body: {
          reconnectId: 'sender-id',
          returnUrl: api.identity.getRedirectURL('connections-complete'),
        },
      },
    }),
  );
});

it('requires explicit confirmation before disconnecting the selected account', async () => {
  const { api } = setup();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  await userEvent.click(screen.getByRole('button', { name: 'Disconnect account: Recruiter' }));
  expect(api.runtime.sendMessage).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await userEvent.click(screen.getByRole('button', { name: 'Disconnect account: Recruiter' }));
  await waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'talentscout:request',
      request: { path: '/api/connections/sender-id/disconnect', method: 'POST', body: {} },
    }),
  );
});

it('rejects a completion from a different login flow', async () => {
  const { api } = setup();
  api.identity.launchWebAuthFlow.mockResolvedValue(
    'https://' +
      'a'.repeat(32) +
      '.chromiumapp.org/connections-complete?state=another-flow&status=connected',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Connect LinkedIn' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Invalid connection response.');
  expect(screen.queryByText('Account connected.')).toBeNull();
});
