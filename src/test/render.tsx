import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../app/context';
import type { Settings } from '../domain/types';
import { createTestClient } from './queryClient';

export const testBaseUrl = 'http://localhost:5262';
export const testApiKey = 'a'.repeat(32);

export const liveSettings = (patch: Partial<Settings> = {}): Settings => ({
  mode: 'live',
  baseUrl: testBaseUrl,
  apiKey: testApiKey,
  ...patch,
});

export const demoSettings = (patch: Partial<Settings> = {}): Settings => ({
  mode: 'demo',
  baseUrl: testBaseUrl,
  apiKey: '',
  ...patch,
});

export interface RenderWithAppOptions {
  settings?: Settings;
  client?: QueryClient;
  path?: string;
  router?: boolean;
}

export function renderWithApp(
  ui: ReactElement,
  {
    settings = liveSettings(),
    client = createTestClient(),
    path = '/',
    router = true,
  }: RenderWithAppOptions = {},
) {
  const routed = (children: ReactNode) =>
    router ? <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter> : children;
  const view = render(
    <QueryClientProvider client={client}>
      <AppProvider initial={settings}>{routed(ui)}</AppProvider>
    </QueryClientProvider>,
  );
  return { ...view, client };
}
