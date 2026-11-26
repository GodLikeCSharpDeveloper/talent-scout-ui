import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter } from 'react-router-dom';
import { AppProvider } from './app/context';
import { App } from './app/App';
import { readSettings } from './platform/settings';
import './styles.css';
import './theme.css';
import { initializePreferences } from './preferences/store';
import { RealtimeProvider } from './realtime/Realtime';
const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15000,
      refetchInterval: false,
      retry: false,
      refetchOnWindowFocus: true,
    },
    mutations: { retry: false },
  },
});
await initializePreferences();
const settings = await readSettings();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <AppProvider initial={settings}>
        <RealtimeProvider>
          <HashRouter>
            <App />
          </HashRouter>
        </RealtimeProvider>
      </AppProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
