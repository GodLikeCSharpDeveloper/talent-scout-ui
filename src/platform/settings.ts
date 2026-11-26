import type { Settings } from '../domain/types';
export const isExtension = () => typeof chrome !== 'undefined' && !!chrome.runtime?.id;
const defaults: Settings = { baseUrl: 'http://localhost:5262', apiKey: '', mode: 'demo' };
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
export async function readSettings(): Promise<Settings> {
  if (isExtension()) {
    const [local, session] = await Promise.all([
      chrome.storage.local.get('connection'),
      chrome.storage.session.get(['connection', 'apiKey']),
    ]);
    const connection = local.connection as Partial<Omit<Settings, 'apiKey'>> | undefined;
    return {
      ...defaults,
      ...connection,
      apiKey: typeof session.apiKey === 'string' ? session.apiKey : '',
      ...(session.connection as Settings | undefined),
    };
  }
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem('talentscout.connection') ?? '{}'),
      apiKey: sessionStorage.getItem('talentscout.key') ?? '',
    };
  } catch {
    return defaults;
  }
}
export async function writeSettings(settings: Settings): Promise<void> {
  const { apiKey, ...connection } = settings;
  if (isExtension()) {
    // One session value prevents another tab from observing mismatched server/key.
    await chrome.storage.local.set({ connection });
    await chrome.storage.session.set({ connection: settings });
    await chrome.storage.session.remove('apiKey');
  } else {
    localStorage.setItem('talentscout.connection', JSON.stringify(connection));
    sessionStorage.setItem('talentscout.key', apiKey);
  }
}
