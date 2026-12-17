// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { fakeAuthChrome, signedInUser, stubAuthServer, unipileUrl } from '../test/auth';
import { jsonResponse, stubFetch } from '../test/http';
import { connectionsOf } from '../test/fixtures';
import { demoSettings, liveSettings, renderWithApp } from '../test/render';
import type { ApiRequest } from '../domain/types';

const gateHeading = { name: 'Connect LinkedIn to continue' };
const mainNavigation = { name: 'Main navigation' };

function renderLinkedInGate() {
  const browser = fakeAuthChrome();
  let connected = false;
  browser.api.runtime.sendMessage.mockImplementation(
    async ({ request }: { request: ApiRequest }) =>
      request.path === '/api/auth/me'
        ? { ok: true, data: { ...signedInUser, linkedInConnected: connected } }
        : connected
          ? { ok: true, data: [] }
          : { ok: false, status: 403, error: 'Connect LinkedIn to continue.' },
  );
  stubFetch((url) => {
    if (url.endsWith('/api/connections')) return jsonResponse(connectionsOf());
    connected = true;
    return jsonResponse({ url: unipileUrl, flowState: 'unipile-flow' });
  });
  renderWithApp(<App />, {
    settings: liveSettings({
      baseUrl: 'https://api.example',
      apiKey: '',
      sessionToken: 's'.repeat(43),
      user: signedInUser,
    }),
  });
  return browser;
}

function renderDemoSettings() {
  fakeAuthChrome();
  renderWithApp(<App />, { settings: demoSettings(), path: '/settings' });
}

describe('App', () => {
  it('opens the workspace after signing in with LinkedIn', async () => {
    // Arrange
    fakeAuthChrome();
    stubAuthServer();
    renderWithApp(<App />, { settings: liveSettings({ apiKey: '' }) });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with LinkedIn' }));

    // Assert
    expect(await screen.findByRole('navigation', mainNavigation)).toBeTruthy();
  });

  it('blocks the workspace after sign-in until LinkedIn is connected', async () => {
    // Act
    renderLinkedInGate();

    // Assert
    expect(await screen.findByRole('heading', gateHeading)).toBeTruthy();
    expect(screen.queryByRole('navigation', mainNavigation)).toBeNull();
  });

  it('opens the workspace once LinkedIn is connected through Unipile', async () => {
    // Arrange
    const { api } = renderLinkedInGate();
    await screen.findByRole('heading', gateHeading);

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Connect LinkedIn' }));

    // Assert
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: unipileUrl,
      interactive: true,
    });
    expect(await screen.findByRole('navigation', mainNavigation)).toBeTruthy();
    expect(screen.queryByRole('heading', gateHeading)).toBeNull();
  });

  it('shows the demo banner in demo mode', () => {
    // Act
    renderDemoSettings();

    // Assert
    expect(screen.getByText(/sample data, no API requests/)).toBeTruthy();
  });

  it('leaves demo mode for the sign-in page from settings', async () => {
    // Arrange
    renderDemoSettings();

    // Act
    await userEvent.click(screen.getAllByRole('button', { name: 'Sign in with LinkedIn' }).at(-1)!);

    // Assert
    await screen.findByLabelText('API address');
    expect(screen.queryByText(/sample data, no API requests/)).toBeNull();
  });

  it('switches all route and navigation labels without a page reload', async () => {
    // Arrange
    renderDemoSettings();

    // Act
    await userEvent.click(screen.getByRole('combobox', { name: 'Interface language' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Українська' }));

    // Assert
    expect(await screen.findByRole('heading', { name: 'Налаштування', level: 1 })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Кандидати' })).toBeTruthy();
  });
  it('shows only the admin panel to an administrator session', async () => {
    // Arrange
    const browser = fakeAuthChrome();
    browser.api.runtime.sendMessage.mockImplementation(
      async ({ request }: { request: ApiRequest }) => ({
        ok: true,
        data:
          request.path === '/api/auth/me'
            ? { id: 'admin-1', name: 'Admin', email: null, linkedInConnected: false, isAdmin: true }
            : [],
      }),
    );

    // Act
    renderWithApp(<App />, {
      settings: liveSettings({
        apiKey: '',
        sessionToken: 's'.repeat(43),
        user: { id: 'admin-1', name: 'Admin', isAdmin: true },
      }),
    });

    // Assert
    expect(await screen.findByRole('heading', { name: 'Administration' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Administration' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Campaigns' })).toBeNull();
    expect(screen.queryByRole('heading', gateHeading)).toBeNull();
  });

  it('does not show the admin panel to a recruiter', async () => {
    // Arrange
    const browser = fakeAuthChrome();
    browser.api.runtime.sendMessage.mockImplementation(
      async ({ request }: { request: ApiRequest }) => ({
        ok: true,
        data:
          request.path === '/api/auth/me'
            ? { ...signedInUser, linkedInConnected: true, isAdmin: true }
            : [],
      }),
    );
    stubFetch(() => jsonResponse(connectionsOf()));

    // Act
    renderWithApp(<App />, {
      settings: liveSettings({ apiKey: '', sessionToken: 's'.repeat(43), user: signedInUser }),
      path: '/admin',
    });

    // Assert
    await screen.findByRole('navigation', mainNavigation);
    expect(screen.queryByRole('link', { name: 'Administration' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Administration' })).toBeNull();
  });
});
