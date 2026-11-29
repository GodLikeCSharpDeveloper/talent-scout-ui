import { extensionRedirect, fakeChrome } from './chrome';
import { aConnection, connectionsOf } from './fixtures';
import { jsonResponse, stubFetch } from './http';

export const signInCode = 'c'.repeat(43);
export const sessionToken = 't'.repeat(43);
export const signedInUser = { id: 'user-1', name: 'Recruiter', email: null };
export const linkedInAuthorizationUrl = 'https://www.linkedin.com/oauth/v2/authorization?x=1';
export const unipileUrl = 'https://account.unipile.com/login';
export const signedInRedirect =
  extensionRedirect('signin-complete') + '?state=sign-in-flow&status=signed-in&code=' + signInCode;
export const unipileConnectedRedirect =
  extensionRedirect('connections-complete') + '?state=unipile-flow&status=connected';

export function fakeAuthChrome() {
  const browser = fakeChrome();
  browser.api.identity.getRedirectURL.mockImplementation((path?: string) =>
    extensionRedirect(path ?? ''),
  );
  browser.api.identity.launchWebAuthFlow.mockImplementation(async ({ url }) =>
    url.startsWith('https://account.unipile.com') ? unipileConnectedRedirect : signedInRedirect,
  );
  return browser;
}

export function stubAuthServer({ linkedInConnected = true, linkedInAvailable = true } = {}) {
  return stubFetch((url) => {
    if (url.endsWith('/api/auth/linkedin/start'))
      return jsonResponse({ url: linkedInAuthorizationUrl, flowState: 'sign-in-flow' });
    if (url.endsWith('/api/auth/session/exchange'))
      return jsonResponse({ sessionToken, user: signedInUser, linkedInConnected });
    if (url.endsWith('/api/connections'))
      return jsonResponse({
        ...connectionsOf(
          ...(linkedInConnected ? [aConnection({ id: 'c1', externalId: 'acc' })] : []),
        ),
        linkedInAvailable,
      });
    if (url.endsWith('/api/connections/LinkedIn/connect'))
      return jsonResponse({ url: unipileUrl, flowState: 'unipile-flow' });
    return jsonResponse({}, 404);
  });
}
