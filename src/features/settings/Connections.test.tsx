// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConnectionsPanel } from './Connections';
import { extensionRedirect, fakeChrome } from '../../test/chrome';
import { aConnection, connectionsOf } from '../../test/fixtures';
import { createTestClient } from '../../test/queryClient';
import { liveSettings, renderWithApp } from '../../test/render';
import type { Connections, IntegrationConnection } from '../../domain/types';

const reconnect = { name: 'Reconnect account: Recruiter' };
const disconnect = { name: 'Disconnect account: Recruiter' };

function setup(...connections: IntegrationConnection[]) {
  const browser = fakeChrome();
  const data: Connections = connectionsOf(...connections);
  const client = createTestClient({ staleTime: Infinity });
  client.setQueryData(['connections'], data);
  browser.api.runtime.sendMessage.mockImplementation(async ({ request }) => ({
    ok: true,
    data: request.path.endsWith('/connect')
      ? { url: 'https://account.unipile.com/connect', flowState: 'test-flow' }
      : data,
  }));
  renderWithApp(<ConnectionsPanel />, {
    client,
    settings: liveSettings({ apiKey: 'key' }),
    router: false,
  });
  return browser;
}

const connectRequest = (reconnectId: string | null) => ({
  type: 'talentscout:request',
  request: {
    path: '/api/connections/LinkedIn/connect',
    method: 'POST',
    body: { reconnectId, returnUrl: extensionRedirect('connections-complete') },
  },
});

it('opens Hosted Auth for a new LinkedIn account without a reconnect identity', async () => {
  // Arrange
  const { api } = setup();

  // Act
  await userEvent.click(screen.getByRole('button', { name: 'Connect LinkedIn' }));

  // Assert
  await waitFor(() =>
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: 'https://account.unipile.com/connect',
      interactive: true,
    }),
  );
  expect(api.runtime.sendMessage).toHaveBeenCalledWith(connectRequest(null));
});

it('opens Hosted Auth from the reconnect button and sends only the reconnect identity to the backend', async () => {
  // Arrange
  const { api } = setup(aConnection({ status: 'NeedsReconnect' }));

  // Act
  await userEvent.click(screen.getByRole('button', reconnect));

  // Assert
  await waitFor(() =>
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: 'https://account.unipile.com/connect',
      interactive: true,
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole('button', reconnect).hasAttribute('disabled')).toBe(false),
  );
  expect(screen.queryByRole('alert')).toBeNull();
  expect(api.runtime.sendMessage).toHaveBeenCalledWith(connectRequest('sender-id'));
});

it('offers neither reconnect nor a second LinkedIn connection for a connected account', () => {
  // Act
  setup(aConnection());

  // Assert
  expect(screen.queryByRole('button', reconnect)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Connect LinkedIn' })).toBeNull();
});

it('does not disconnect an account when the confirmation is declined', async () => {
  // Arrange
  const { api } = setup(aConnection({ status: 'NeedsReconnect' }));
  vi.spyOn(window, 'confirm').mockReturnValue(false);

  // Act
  await userEvent.click(screen.getByRole('button', disconnect));

  // Assert
  expect(api.runtime.sendMessage).not.toHaveBeenCalled();
});

it('disconnects the selected account after explicit confirmation', async () => {
  // Arrange
  const { api } = setup(aConnection({ status: 'NeedsReconnect' }));
  vi.spyOn(window, 'confirm').mockReturnValue(true);

  // Act
  await userEvent.click(screen.getByRole('button', disconnect));

  // Assert
  await waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'talentscout:request',
      request: { path: '/api/connections/sender-id/disconnect', method: 'POST', body: {} },
    }),
  );
});

it('rejects a completion from a different login flow', async () => {
  // Arrange
  const { api } = setup(aConnection({ status: 'NeedsReconnect' }));
  api.identity.launchWebAuthFlow.mockResolvedValue(
    extensionRedirect('connections-complete') + '?state=another-flow&status=connected',
  );

  // Act
  await userEvent.click(screen.getByRole('button', reconnect));

  // Assert
  expect((await screen.findByRole('alert')).textContent).toContain('Invalid connection response.');
  expect(screen.queryByText('Account connected.')).toBeNull();
});
