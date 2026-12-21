import type { Settings } from '../domain/types';
export const isExtension = () => typeof chrome !== 'undefined' && !!chrome.runtime?.id;
export const productionApiUrl = 'https://18-159-191-111.sslip.io';
export const developmentApiUrl = 'http://localhost:5262';
export const apiAddressEditable = () => import.meta.env.DEV;
export const defaultBaseUrl = () => import.meta.env.VITE_API_URL || (import.meta.env.DEV ? developmentApiUrl : productionApiUrl);
const defaultSettings = (): Settings => ({ baseUrl: defaultBaseUrl(), apiKey: '', mode: 'live' });
export function normalizeBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Enter a complete API address, for example http://localhost:5262.');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname !== '/' && url.pathname !== '')
  )
    throw new Error('Укажите адрес сервера без пути, параметров и пароля.');
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    throw new Error('Для удалённого сервера используйте HTTPS.');
  return url.origin;
}
function withServerAddress(settings: Settings): Settings {
  return apiAddressEditable() ? settings : { ...settings, baseUrl: defaultBaseUrl() };
}
export async function readSettings(): Promise<Settings> {
  if (isExtension()) {
    const [local, session] = await Promise.all([
      chrome.storage.local.get(['connection', 'authentication']),
      chrome.storage.session.get(['connection', 'apiKey']),
    ]);
    const connection = local.connection as Partial<Omit<Settings, 'apiKey'>> | undefined;
    const authentication = local.authentication as Pick<Settings, 'baseUrl' | 'sessionToken' | 'user'> | undefined;
    const settings = withServerAddress({
      ...defaultSettings(),
      ...connection,
      apiKey: typeof session.apiKey === 'string' ? session.apiKey : '',
      ...(session.connection as Settings | undefined),
    });
    return authentication?.baseUrl === settings.baseUrl
      ? { ...settings, sessionToken: authentication.sessionToken, user: authentication.user }
      : settings;
  }
  try {
    return withServerAddress({
      ...defaultSettings(),
      ...JSON.parse(localStorage.getItem('talentscout.connection') ?? '{}'),
      apiKey: sessionStorage.getItem('talentscout.key') ?? '',
    });
  } catch {
    return defaultSettings();
  }
}
export async function writeSettings(settings: Settings): Promise<void> {
  const { apiKey, sessionToken, user, ...connection } = settings;
  if (isExtension()) {
    if (sessionToken) {
      await chrome.storage.local.set({ connection, authentication: { baseUrl: settings.baseUrl, sessionToken, user } });
      await chrome.storage.session.remove('connection');
      await chrome.storage.session.remove('apiKey');
      return;
    }
    await chrome.storage.local.remove('authentication');
    await chrome.storage.local.set({ connection });
    await chrome.storage.session.set({ connection: settings });
    await chrome.storage.session.remove('apiKey');
  } else {
    localStorage.setItem('talentscout.connection', JSON.stringify(connection));
    sessionStorage.setItem('talentscout.key', apiKey);
  }
}
