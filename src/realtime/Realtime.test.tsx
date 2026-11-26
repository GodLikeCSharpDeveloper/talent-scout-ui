// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider, useApp } from '../app/context';
import { RealtimeProvider, useRealtime } from './Realtime';
import { i18n } from '../i18n';
const mocks = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => void>(),
  start: vi.fn(async () => {}),
  stop: vi.fn(async () => {}),
  url: vi.fn(),
}));
vi.mock('@microsoft/signalr', () => ({
  HttpTransportType: { WebSockets: 1 },
  LogLevel: { None: 6 },
  HubConnectionBuilder: class {
    withUrl(...args: unknown[]) {
      mocks.url(...args);
      return this;
    }
    configureLogging() {
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    build() {
      return {
        start: mocks.start,
        stop: mocks.stop,
        on: (name: string, callback: (...args: unknown[]) => void) =>
          mocks.handlers.set(name, callback),
        onreconnecting: (callback: () => void) => mocks.handlers.set('reconnecting', callback),
        onreconnected: (callback: () => void) => mocks.handlers.set('reconnected', callback),
        onclose: (callback: () => void) => mocks.handlers.set('close', callback),
      };
    }
  },
}));
function Probe() {
  const { status, operations } = useRealtime();
  return (
    <div>
      {status} · {operations.length}
    </div>
  );
}
function NoticeProbe() {
  const { notice } = useApp();
  return <span>{notice?.text}</span>;
}
let client: QueryClient;
beforeEach(async () => {
  mocks.handlers.clear();
  mocks.start.mockClear();
  mocks.stop.mockClear();
  mocks.url.mockClear();
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  client?.clear();
  vi.unstubAllGlobals();
});
it('receives push updates, tracks AI progress, reconnects and stops cleanly', async () => {
  client = new QueryClient();
  const refresh = vi.spyOn(client, 'invalidateQueries');
  const view = render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'secret-key' }}
      >
        <RealtimeProvider>
          <Probe />
        </RealtimeProvider>
      </AppProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('connected · 0');
  expect(mocks.url.mock.calls[0][0]).toBe('http://localhost:5262/hubs/workspace');
  act(() => {
    mocks.handlers.get('OperationProgress')!({
      campaignId: 'c1',
      enrollmentId: 'e1',
      operation: 'Screening',
      state: 'Running',
    });
  });
  expect(screen.getByText('connected · 1')).toBeTruthy();
  act(() => {
    mocks.handlers.get('WorkspaceChanged')!({ entities: ['Enrollment'] });
  });
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  act(() => {
    mocks.handlers.get('reconnecting')!();
  });
  expect(screen.getByText('reconnecting · 0')).toBeTruthy();
  act(() => {
    mocks.handlers.get('reconnected')!();
  });
  expect(screen.getByText('connected · 0')).toBeTruthy();
  view.unmount();
  expect(mocks.stop).toHaveBeenCalledOnce();
});
it('uses a short ticket for the WebSocket instead of placing the API key in its URL', async () => {
  const fetcher = vi.fn(
    async () => new Response(JSON.stringify({ ticket: 'short-lived-ticket' }), { status: 200 }),
  );
  vi.stubGlobal('fetch', fetcher);
  client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'long-lived-secret' }}
      >
        <RealtimeProvider>
          <Probe />
        </RealtimeProvider>
      </AppProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('connected · 0');
  const factory = mocks.url.mock.calls[0][1].accessTokenFactory;
  expect(await factory()).toBe('short-lived-ticket');
  expect(fetcher).toHaveBeenCalledWith(
    'http://localhost:5262/api/realtime/ticket',
    expect.objectContaining({
      headers: expect.objectContaining({ 'X-Api-Key': 'long-lived-secret' }),
    }),
  );
});

it('receives a server search notification with the correct approval mode and ignores duplicate events', async () => {
  client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <AppProvider initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'key' }}>
        <RealtimeProvider>
          <Probe />
          <NoticeProbe />
        </RealtimeProvider>
      </AppProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('connected · 0');
  const event = {
    id: 'batch-1',
    type: 'SearchCompleted',
    campaignId: 'c1',
    campaignName: 'Backend team',
    count: 50,
    automaticApproval: false,
  };
  act(() => mocks.handlers.get('WorkspaceNotification')!(event));
  expect(
    screen.getByText('Backend team: found 50 candidates. Review and approve suitable profiles.'),
  ).toBeTruthy();
  act(() => mocks.handlers.get('WorkspaceNotification')!({ ...event, automaticApproval: true }));
  expect(screen.queryByText(/approved automatically/)).toBeNull();
  act(() =>
    mocks.handlers.get('WorkspaceNotification')!({
      ...event,
      id: 'batch-2',
      automaticApproval: true,
    }),
  );
  expect(
    screen.getByText(
      'Backend team: found 50 candidates. Suitable profiles will be approved automatically.',
    ),
  ).toBeTruthy();
});
