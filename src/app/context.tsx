import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createApi, type Api } from '../api/client';
import type { Settings } from '../domain/types';
import { isExtension, readSettings, writeSettings } from '../platform/settings';
type Notice = {
  kind: 'success' | 'error';
  text: string;
} | null;
interface Context {
  settings: Settings;
  api: Api;
  saveSettings: (settings: Settings) => Promise<void>;
  notify: (text: string, kind?: 'success' | 'error') => void;
  notice: Notice;
  dismiss: () => void;
}
const AppContext = createContext<Context | null>(null);
export function AppProvider({ initial, children }: { initial: Settings; children: ReactNode }) {
  const [settings, setSettings] = useState(initial);
  const [notice, setNotice] = useState<Notice>(null);
  const notify = useCallback(
    (text: string, kind: 'success' | 'error' = 'success') => setNotice({ text, kind }),
    [],
  );
  const dismiss = useCallback(() => setNotice(null), []);
  const client = useQueryClient();
  const currentSettings = useRef(settings);
  const api = useMemo(() => createApi(settings), [settings]);
  const applySettings = useCallback(
    async (next: Settings) => {
      const current = currentSettings.current;
      if (
        current.baseUrl === next.baseUrl &&
        current.apiKey === next.apiKey &&
        current.sessionToken === next.sessionToken && current.user?.id === next.user?.id && current.user?.name === next.user?.name &&
        current.mode === next.mode
      )
        return;
      currentSettings.current = next;
      await client.cancelQueries();
      client.clear();
      setSettings(next);
    },
    [client],
  );
  useEffect(() => {
    if (!isExtension()) return;
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if ((area === 'session' && changes.connection) || (area === 'local' && (changes.authentication || changes.connection))) void readSettings().then(applySettings);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, [applySettings]);
  useEffect(() => {
    const expired = () => {
      const next = { ...currentSettings.current, apiKey: '', sessionToken: undefined, user: undefined };
      void writeSettings(next).then(() => applySettings(next));
      notify('Your session expired. Sign in again.', 'error');
    };
    window.addEventListener('talentscout:session-expired', expired);
    return () => window.removeEventListener('talentscout:session-expired', expired);
  }, [applySettings, notify]);
  useEffect(() => {
    const required = () => void client.invalidateQueries({ queryKey: ['auth', 'me'] });
    window.addEventListener('talentscout:linkedin-required', required);
    return () => window.removeEventListener('talentscout:linkedin-required', required);
  }, [client]);
  async function saveSettings(next: Settings) {
    await writeSettings(next);
    await applySettings(next);
  }
  return (
    <AppContext.Provider
      value={{
        settings,
        api,
        saveSettings,
        notice,
        notify,
        dismiss,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppProvider required');
  return ctx;
}
