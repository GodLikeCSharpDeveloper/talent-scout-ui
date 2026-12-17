import type { Connections, Settings } from '../domain/types';
import { isExtension, normalizeBaseUrl } from './settings';
import { executeRequest } from './transport';

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function request<T>(settings: Settings, path: string, body?: unknown): Promise<T> {
  const reply = await executeRequest(settings, { path, method: body === undefined ? 'GET' : 'POST', body });
  if (!reply.ok) throw new Error(reply.error);
  return reply.data as T;
}

export function signInToServer(baseUrl: string): Promise<Settings> {
  const settings: Settings = { baseUrl: normalizeBaseUrl(baseUrl.trim()), apiKey: '', mode: 'live' };
  if (!isExtension() || !chrome.identity?.launchWebAuthFlow)
    throw new Error('Reload the extension to enable account sign-in.');
  return chrome.permissions.request({ origins: [`${settings.baseUrl}/*`] }).then(async granted => {
    if (!granted) throw new Error('Server access was denied. Allow access to your API address and try again.');
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const proofChallenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    const returnUrl = chrome.identity.getRedirectURL('signin-complete');
    const start = await request<{url: string; flowState: string}>(settings, '/api/auth/linkedin/start', { returnUrl, proofChallenge });
    const completed = await chrome.identity.launchWebAuthFlow({ url: start.url, interactive: true });
    if (!completed) throw new Error('Sign-in was not completed.');
    const result = new URL(completed);
    const expected = new URL(returnUrl);
    if (result.origin !== expected.origin || result.pathname !== expected.pathname || result.searchParams.get('state') !== start.flowState)
      throw new Error('Invalid sign-in response.');
    const code = result.searchParams.get('code');
    if (result.searchParams.get('status') !== 'signed-in' || !code)
      throw new Error(result.searchParams.get('message') || 'Sign-in was not completed.');
    const session = await request<{sessionToken: string; user: NonNullable<Settings['user']>}>(settings, '/api/auth/session/exchange', { code, verifier });
    if (typeof session.sessionToken !== 'string' || !session.user?.id) throw new Error('Invalid sign-in response.');
    return { ...settings, sessionToken: session.sessionToken, user: session.user };
  });
}

export async function signInAsAdministrator(baseUrl: string, login: string, password: string): Promise<Settings> {
  const settings: Settings = { baseUrl: normalizeBaseUrl(baseUrl.trim()), apiKey: '', mode: 'live' };
  if (!isExtension()) throw new Error('Reload the extension to enable account sign-in.');
  const granted = await chrome.permissions.request({ origins: [`${settings.baseUrl}/*`] });
  if (!granted) throw new Error('Server access was denied. Allow access to your API address and try again.');
  const session = await request<{ sessionToken: string; user: NonNullable<Settings['user']> }>(settings, '/api/admin/login', { login, password });
  if (typeof session.sessionToken !== 'string' || !session.user?.id) throw new Error('Invalid sign-in response.');
  return { ...settings, sessionToken: session.sessionToken, user: { ...session.user, isAdmin: true } };
}

export async function connectOutreachAfterSignIn(settings: Settings) {
  const accounts = await request<Connections>(settings, '/api/connections');
  if (accounts.connections.some(c => c.provider === 'LinkedIn' && c.status === 'Connected')) return;
  if (!accounts.linkedInAvailable) throw new Error('Sign-in succeeded. Configure Unipile on the server to enable outreach.');
  const returnUrl = chrome.identity.getRedirectURL('connections-complete');
  const start = await request<{url: string; flowState: string}>(settings, '/api/connections/LinkedIn/connect', { returnUrl });
  const completed = await chrome.identity.launchWebAuthFlow({ url: start.url, interactive: true });
  if (!completed) throw new Error('Signed in. Connect LinkedIn in settings to enable outreach.');
  const result = new URL(completed);
  const expected = new URL(returnUrl);
  if (result.origin !== expected.origin || result.pathname !== expected.pathname || result.searchParams.get('state') !== start.flowState || result.searchParams.get('status') !== 'connected')
    throw new Error('Signed in. Connect LinkedIn in settings to enable outreach.');
}
