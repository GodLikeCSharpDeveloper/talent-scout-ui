// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from '../../app/context';
import { RealtimeProvider } from '../../realtime/Realtime';
import { CandidateTable } from './CandidateTable';
import { candidatePageDefaults, candidatePageKey } from '../../api/candidatePage';
import { fakeChrome } from '../../test/chrome';
import { i18n } from '../../i18n';
import { linkedInStatus, linkedInStatusOrder } from '../../domain/linkedinStatus';
import type { ApiReply, Campaign, Enrollment } from '../../domain/types';

const hub = vi.hoisted(() => ({ handlers: new Map<string, () => void>() }));
vi.mock('@microsoft/signalr', () => ({
  HttpTransportType: { WebSockets: 1 },
  LogLevel: { None: 6 },
  HubConnectionBuilder: class {
    withUrl() {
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
        start: async () => {},
        stop: async () => {},
        on: (name: string, callback: () => void) => hub.handlers.set(name, callback),
        onreconnecting() {},
        onreconnected() {},
        onclose() {},
      };
    }
  },
}));

let client: QueryClient;
beforeEach(async () => {
  hub.handlers.clear();
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

function setup(holdFirst = false) {
  const rows: Enrollment[] = Array.from({ length: 20 }, (_, i) => ({
    id: `e${i}`,
    candidateId: `p${i}`,
    name: `Person ${String(i).padStart(2, '0')}`,
    status: 'Rejected',
    fitScore: 0.99 - i / 100,
    assessment: 'Saved assessment',
    hasSentInitialMessage: false,
    hasSentInvitation: false,
    approvalStatus: 'Pending',
    invitationApprovalStatus: 'Pending',
  }));
  const requests: URL[] = [];
  let releaseOld: (() => void) | undefined;
  const { api } = fakeChrome();
  api.runtime.sendMessage.mockImplementation(async ({ request }) => {
    const url = new URL(request.path, 'http://localhost:5262');
    if (!url.pathname.endsWith('/candidates/page')) return { ok: true, data: {} };
    requests.push(url);
    const page = Number(url.searchParams.get('page'));
    const size = Number(url.searchParams.get('pageSize'));
    const descending = url.searchParams.get('descending') === 'true';
    const ordered = [...rows].sort(
      (a, b) =>
        (descending ? -1 : 1) *
        (url.searchParams.get('sortBy') === 'Name'
          ? a.name.localeCompare(b.name)
          : url.searchParams.get('sortBy') === 'LinkedInStatus'
            ? linkedInStatusOrder.indexOf(linkedInStatus(a)) -
                linkedInStatusOrder.indexOf(linkedInStatus(b)) || a.name.localeCompare(b.name)
            : a.fitScore! - b.fitScore!),
    );
    const data = structuredClone({
      items: ordered.slice((page - 1) * size, page * size),
      total: rows.length,
      page,
      pageSize: size,
    });
    if (holdFirst && requests.length === 1)
      return new Promise<ApiReply>((resolve) => {
        releaseOld = () => resolve({ ok: true, data });
      });
    return { ok: true, data };
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        <RealtimeProvider>
          <CandidateTable
            campaign={{ id: 'c1', jobTitle: 'Developer', status: 'Draft' } as Campaign}
          />
        </RealtimeProvider>
      </AppProvider>
    </QueryClientProvider>,
  );
  return { rows, requests, releaseOld: () => releaseOld?.() };
}

it('refetches the same sorted page on SignalR updates and never prepends an out-of-page candidate', async () => {
  const { rows, requests } = setup();
  const user = userEvent.setup();
  await screen.findByText('Person 00');
  await user.click(screen.getByRole('button', { name: 'Candidate' }));
  await waitFor(() =>
    expect(screen.getByRole('columnheader', { name: 'Candidate' }).getAttribute('aria-sort')).toBe(
      'ascending',
    ),
  );
  await user.click(await screen.findByRole('button', { name: 'Next page' }));
  await screen.findByText('Person 08');
  rows.push({ ...rows[0], id: 'new', name: 'Person 99', fitScore: 1 });
  act(() => hub.handlers.get('WorkspaceChanged')!());
  await screen.findByText('21 candidates');
  expect(screen.queryByText('Person 99')).toBeNull();
  expect(screen.getByText('Showing 9–16 of 21')).toBeTruthy();
  expect(requests.at(-1)!.searchParams.get('page')).toBe('2');
  expect(requests.at(-1)!.searchParams.get('sortBy')).toBe('Name');
  expect(requests.at(-1)!.searchParams.get('descending')).toBe('false');

  rows[8].name = 'Person 00a';
  act(() => hub.handlers.get('WorkspaceChanged')!());
  await screen.findByText('Person 07');
  expect(screen.queryByText('Person 00a')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Candidate' }));
  await screen.findByText('Person 99');
  expect(requests.at(-1)!.searchParams.get('page')).toBe('1');
  expect(requests.at(-1)!.searchParams.get('descending')).toBe('true');
});

it('discards a pending old snapshot when a push update arrives before the first response', async () => {
  const { rows, requests, releaseOld } = setup(true);
  await waitFor(() => expect(requests.length).toBe(1));
  rows.push({ ...rows[0], id: 'latest', name: 'Latest candidate', fitScore: 1 });
  act(() => hub.handlers.get('WorkspaceChanged')!());
  await screen.findByText('Latest candidate');
  await act(async () => {
    releaseOld();
  });
  expect(screen.getByText('Latest candidate')).toBeTruthy();
  expect(
    client.getQueryData<{ items: Enrollment[] }>(candidatePageKey('c1', candidatePageDefaults))!
      .items[0].name,
  ).toBe('Latest candidate');
});

it('keeps the LinkedIn status sort and current page when SignalR changes a candidate state', async () => {
  const { rows, requests } = setup();
  rows.forEach((row) => {
    row.linkedInStatus = 'Pending';
  });
  await screen.findByText('Person 00');
  await userEvent.click(screen.getByRole('button', { name: 'LinkedIn status' }));
  await waitFor(() => expect(requests.at(-1)!.searchParams.get('sortBy')).toBe('LinkedInStatus'));
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await screen.findByText('Person 08');
  rows[8].linkedInStatus = 'Failed';
  act(() => hub.handlers.get('WorkspaceChanged')!());
  await screen.findByText('Person 16');
  expect(screen.queryByText('Person 08')).toBeNull();
  expect(requests.at(-1)!.searchParams.get('page')).toBe('2');
  expect(requests.at(-1)!.searchParams.get('sortBy')).toBe('LinkedInStatus');
});
