import { describe, expect, it } from 'vitest';
import { connectOutreachAfterSignIn, signInToServer } from './authentication';
import { extensionRedirect } from '../test/chrome';
import {
  fakeAuthChrome,
  linkedInAuthorizationUrl,
  sessionToken,
  signedInRedirect,
  signedInUser,
  signInCode,
  stubAuthServer,
  unipileUrl,
} from '../test/auth';
import { liveSettings, testBaseUrl } from '../test/render';

const base64url = /^[A-Za-z0-9_-]{43}$/;
const challengeOf = async (verifier: string) =>
  Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))).toString(
    'base64url',
  );

describe('signInToServer', () => {
  it('requests host permission for the API origin', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    stubAuthServer();

    // Act
    await signInToServer(testBaseUrl);

    // Assert
    expect(api.permissions.request).toHaveBeenCalledWith({ origins: [`${testBaseUrl}/*`] });
  });

  it('starts LinkedIn sign-in with the extension return URL and a PKCE challenge', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    const { calls } = stubAuthServer();

    // Act
    await signInToServer(testBaseUrl);

    // Assert
    const start = calls.find((call) => call.url.endsWith('/api/auth/linkedin/start'))!;
    expect(start.body?.returnUrl).toBe(extensionRedirect('signin-complete'));
    expect(start.body?.proofChallenge).toMatch(base64url);
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledOnce();
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: linkedInAuthorizationUrl,
      interactive: true,
    });
  });

  it('exchanges the code with the verifier that matches the challenge', async () => {
    // Arrange
    fakeAuthChrome();
    const { calls } = stubAuthServer();

    // Act
    await signInToServer(testBaseUrl);

    // Assert
    const start = calls.find((call) => call.url.endsWith('/api/auth/linkedin/start'))!;
    const exchange = calls.find((call) => call.url.endsWith('/api/auth/session/exchange'))!;
    expect(exchange.body?.code).toBe(signInCode);
    expect(exchange.body?.verifier).toMatch(base64url);
    expect(await challengeOf(String(exchange.body?.verifier))).toBe(start.body?.proofChallenge);
  });

  it('returns live settings with the issued session', async () => {
    // Arrange
    fakeAuthChrome();
    stubAuthServer();

    // Act
    const settings = await signInToServer(testBaseUrl + '/');

    // Assert
    expect(settings).toEqual({
      mode: 'live',
      baseUrl: testBaseUrl,
      apiKey: '',
      sessionToken,
      user: signedInUser,
    });
  });

  it('rejects a response with a foreign state without exchanging the code', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    const { calls } = stubAuthServer();
    api.identity.launchWebAuthFlow.mockResolvedValue(
      signedInRedirect.replace('state=sign-in-flow', 'state=other'),
    );

    // Act
    const result = signInToServer(testBaseUrl);

    // Assert
    await expect(result).rejects.toThrow('Invalid sign-in response.');
    expect(calls.some((call) => call.url.endsWith('/api/auth/session/exchange'))).toBe(false);
  });

  it('reports a cancelled sign-in', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    stubAuthServer();
    api.identity.launchWebAuthFlow.mockResolvedValue(
      extensionRedirect('signin-complete') + '?state=sign-in-flow&status=error',
    );

    // Act
    const result = signInToServer(testBaseUrl);

    // Assert
    await expect(result).rejects.toThrow('Sign-in was not completed.');
  });

  it('reports the server message of a failed sign-in', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    stubAuthServer();
    api.identity.launchWebAuthFlow.mockResolvedValue(
      extensionRedirect('signin-complete') +
        '?state=sign-in-flow&status=error&message=Access+denied',
    );

    // Act
    const result = signInToServer(testBaseUrl);

    // Assert
    await expect(result).rejects.toThrow('Access denied');
  });

  it('does not contact the server when host permission is denied', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    const { fetcher } = stubAuthServer();
    api.permissions.request.mockResolvedValue(false);

    // Act
    const result = signInToServer(testBaseUrl);

    // Assert
    await expect(result).rejects.toThrow(
      'Server access was denied. Allow access to your API address and try again.',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('connectOutreachAfterSignIn', () => {
  it('does not open Unipile when a LinkedIn account is already connected', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    stubAuthServer({ linkedInConnected: true });

    // Act
    await connectOutreachAfterSignIn(liveSettings({ sessionToken }));

    // Assert
    expect(api.identity.launchWebAuthFlow).not.toHaveBeenCalled();
  });

  it('opens Unipile when no LinkedIn account is connected', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    const { calls } = stubAuthServer({ linkedInConnected: false });

    // Act
    await connectOutreachAfterSignIn(liveSettings({ sessionToken }));

    // Assert
    expect(calls.find((call) => call.url.endsWith('/connect'))?.body).toEqual({
      returnUrl: extensionRedirect('connections-complete'),
    });
    expect(api.identity.launchWebAuthFlow).toHaveBeenCalledWith({
      url: unipileUrl,
      interactive: true,
    });
  });

  it('asks to configure Unipile when the server cannot connect LinkedIn', async () => {
    // Arrange
    fakeAuthChrome();
    stubAuthServer({ linkedInConnected: false, linkedInAvailable: false });

    // Act
    const result = connectOutreachAfterSignIn(liveSettings({ sessionToken }));

    // Assert
    await expect(result).rejects.toThrow(
      'Sign-in succeeded. Configure Unipile on the server to enable outreach.',
    );
  });

  it('rejects a Unipile completion from another flow', async () => {
    // Arrange
    const { api } = fakeAuthChrome();
    stubAuthServer({ linkedInConnected: false });
    api.identity.launchWebAuthFlow.mockResolvedValue(
      extensionRedirect('connections-complete') + '?state=other&status=connected',
    );

    // Act
    const result = connectOutreachAfterSignIn(liveSettings({ sessionToken }));

    // Assert
    await expect(result).rejects.toThrow(
      'Signed in. Connect LinkedIn in settings to enable outreach.',
    );
  });
});
