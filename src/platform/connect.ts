import type { Settings } from '../domain/types';
import { isExtension, normalizeBaseUrl } from './settings';
import { executeRequest } from './transport';

export function connectToServer(baseUrl: string, apiKey: string): Promise<Settings> {
  const next: Settings = {
    baseUrl: normalizeBaseUrl(baseUrl.trim()),
    apiKey: apiKey.trim(),
    mode: 'live',
  };
  if (!isExtension())
    throw new Error(
      'Install the extension from the dist folder to connect to your API. The web preview supports demo mode only.',
    );
  if (next.apiKey.length < 32)
    throw new Error('Enter your TalentScout API key (at least 32 characters).');
  // Request permissions synchronously in the user's click/submit gesture.
  const permission = chrome.permissions.request({ origins: [`${next.baseUrl}/*`] });
  return permission.then(async (granted) => {
    if (!granted)
      throw new Error('Server access was denied. Allow access to your API address and try again.');
    const reply = await executeRequest(next, { path: '/api/integrations/linkedin' }, 10_000);
    if (!reply.ok) throw new Error(reply.error);
    return next;
  });
}
