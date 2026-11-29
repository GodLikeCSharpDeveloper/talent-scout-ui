// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConnectLinkedInPage, SignInPage } from './Authentication';
import { extensionRedirect } from '../../test/chrome';
import {
  fakeAuthChrome,
  sessionToken,
  signedInRedirect,
  signedInUser,
  stubAuthServer,
  unipileUrl,
} from '../../test/auth';
import { liveSettings, renderWithApp, testBaseUrl } from '../../test/render';

const signIn = () => userEvent.click(screen.getByRole('button', { name: 'Sign in with LinkedIn' }));

function renderSignIn() {
  renderWithApp(<SignInPage />, { settings: liveSettings({ apiKey: '' }) });
}

describe('SignInPage', () => {
  it('persists the session after signing in with LinkedIn', async () => {
    // Arrange
    const { api, local, session } = fakeAuthChrome();
    stubAuthServer();
    renderSignIn();

    // Act
    await signIn();

    // Assert
    await screen.findByText('Signed in to TalentScout.');
    expect(local.authentication).toEqual({
      baseUrl: testBaseUrl,
      sessionToken,
      user: signedInUser,
    });
    expect(session.apiKey).toBeUndefined();
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledOnce();
  });

  it('opens Unipile right after sign-in when no LinkedIn account is connected', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    stubAuthServer({ linkedInConnected: false });
    renderSignIn();

    // Act
    await signIn();

    // Assert
    await expect.poll(() => api.identity.launchWebAuthFlow.mock.calls.length).toBe(2);
    expect(api.identity.launchWebAuthFlow).toHaveBeenLastCalledWith({
      url: unipileUrl,
      interactive: true,
    });
  });

  it('shows an error and stores nothing when LinkedIn sign-in is cancelled', async () => {
    // Arrange
    const { api, local } = fakeAuthChrome();
    stubAuthServer();
    api.identity.launchWebAuthFlow.mockResolvedValue(
      extensionRedirect('signin-complete') + '?state=sign-in-flow&status=error',
    );
    renderSignIn();

    // Act
    await signIn();

    // Assert
    expect((await screen.findByRole('alert')).textContent).toContain('Sign-in was not completed.');
    expect(local.authentication).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Sign in with LinkedIn' })).toBeTruthy();
  });

  it('rejects a response with a foreign state', async () => {
    // Arrange
    const { api, local } = fakeAuthChrome();
    const { calls } = stubAuthServer();
    api.identity.launchWebAuthFlow.mockResolvedValue(
      signedInRedirect.replace('state=sign-in-flow', 'state=other'),
    );
    renderSignIn();

    // Act
    await signIn();

    // Assert
    expect((await screen.findByRole('alert')).textContent).toContain('Invalid sign-in response.');
    expect(local.authentication).toBeUndefined();
    expect(calls.some((call) => call.url.endsWith('/api/auth/session/exchange'))).toBe(false);
  });

  it('reports denied host permission and does not contact the server', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    const { fetcher } = stubAuthServer();
    api.permissions.request.mockResolvedValue(false);
    renderSignIn();

    // Act
    await signIn();

    // Assert
    await screen.findByText(
      'Server access was denied. Allow access to your API address and try again.',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows address errors instead of silently blocking form submission', async () => {
    // Arrange
    fakeAuthChrome();
    const { fetcher } = stubAuthServer();
    renderSignIn();
    const address = screen.getByLabelText('API address');
    await userEvent.clear(address);
    await userEvent.type(address, 'localhost');

    // Act
    await signIn();

    // Assert
    await screen.findByText('Enter a complete API address, for example http://localhost:5262.');
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('ConnectLinkedInPage', () => {
  it('connects LinkedIn through Unipile and confirms it', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    stubAuthServer({ linkedInConnected: false });
    renderWithApp(<ConnectLinkedInPage />, {
      settings: liveSettings({ apiKey: '', sessionToken, user: signedInUser }),
    });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Connect LinkedIn' }));

    // Assert
    expect(await screen.findByText('LinkedIn connected.')).toBeTruthy();
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: unipileUrl,
      interactive: true,
    });
  });
});
