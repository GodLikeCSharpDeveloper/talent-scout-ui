import { candidatePageDefaults, candidatePageKey } from '../../api/candidatePage';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeChrome } from '../../test/chrome';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CandidateTable } from './CandidateTable';
import { AppProvider } from '../../app/context';
import { i18n } from '../../i18n';
import type { Campaign, Enrollment } from '../../domain/types';
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('reassesses only checked candidates after confirmation and protects started outreach', async () => {
  await i18n.changeLanguage('en');
  const { api } = fakeChrome();
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  const fetch = vi.fn(
    async () =>
      new Response(JSON.stringify({ status: 'Screened', fitScore: 0.95 }), { status: 200 }),
  );
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const base: Enrollment = {
    id: 'e1',
    candidateId: 'p1',
    name: 'Selected Person',
    status: 'Rejected',
    fitScore: 0.5,
    assessment: 'Old result',
    hasSentInitialMessage: false,
    hasSentInvitation: false,
    approvalStatus: 'Pending',
    invitationApprovalStatus: 'Pending',
  };
  const rows = [
    base,
    { ...base, id: 'e2', name: 'Other Person' },
    { ...base, id: 'e3', name: 'Contacted Person', hasSentInitialMessage: true },
  ];
  const page = { items: rows, total: rows.length, page: 1, pageSize: 8 };
  client.setQueryData(candidatePageKey('c1', candidatePageDefaults), page);
  api.runtime.sendMessage.mockResolvedValue({ ok: true, data: page });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        <CandidateTable
          campaign={
            { id: 'c1', jobTitle: 'Developer', status: 'Paused', minimumFitScore: 0.4 } as Campaign
          }
        />
      </AppProvider>
    </QueryClientProvider>,
  );
  await user.click(screen.getByRole('checkbox', { name: 'Select Selected Person' }));
  await user.click(screen.getByRole('button', { name: 'Reassess with AI' }));
  expect(fetch).not.toHaveBeenCalled();
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Reassess with AI' }),
  );
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(fetch.mock.calls[0]).toEqual([
    expect.stringContaining('/api/enrollments/e1/rescreen-profile'),
    expect.objectContaining({ method: 'POST' }),
  ]);
  await waitFor(() =>
    expect(
      (screen.getByRole('button', { name: 'Reassess with AI' }) as HTMLButtonElement).disabled,
    ).toBe(false),
  );
  await user.click(screen.getByRole('checkbox', { name: 'Select Contacted Person' }));
  expect(
    (screen.getByRole('button', { name: 'Reassess with AI' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  cleanup();
  client.clear();
});
it('translates the pending first-contact state in the table and exposes the actual rejection reason', async () => {
  await i18n.changeLanguage('en');
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  const row: Enrollment = {
    id: 'e1',
    candidateId: 'p1',
    name: 'Example Candidate',
    status: 'Rejected',
    fitScore: 0.5,
    assessment: 'Required experience not confirmed.',
    hasSentInitialMessage: false,
    hasSentInvitation: false,
    approvalStatus: 'Pending',
    invitationApprovalStatus: 'Pending',
  };
  const campaign = {
    id: 'c1',
    jobTitle: 'Developer',
    status: 'Draft',
    minimumFitScore: 0.4,
  } as Campaign;
  client.setQueryData(candidatePageKey('c1', candidatePageDefaults), {
    items: [row],
    total: 1,
    page: 1,
    pageSize: 8,
  });
  render(
    <QueryClientProvider client={client}>
      <AppProvider initial={{ mode: 'demo', baseUrl: 'http://localhost:5262', apiKey: '' }}>
        <CandidateTable campaign={campaign} />
      </AppProvider>
    </QueryClientProvider>,
  );
  expect(screen.getByText('Pending')).toBeTruthy();
  expect(screen.queryByText('Ожидает')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Why rejected?' })).toBeNull();
  await userEvent.hover(screen.getByText('Did not pass screening', { selector: '.badge' }));
  expect(await screen.findByRole('tooltip')).toHaveProperty('textContent', row.assessment);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
  expect(screen.getByText('Showing 1–1 of 1')).toBeTruthy();
  expect(screen.getByText(/1 candidates/)).toBeTruthy();
  cleanup();
  client.clear();
});

it('approves the clicked row only and puts the profile link after first contact', async () => {
  await i18n.changeLanguage('en');
  const { api } = fakeChrome();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const base = {
    id: 'e1',
    candidateId: 'p1',
    name: 'First Person',
    status: 'Screened',
    fitScore: 0.9,
    hasSentInitialMessage: false,
    hasSentInvitation: false,
    approvalStatus: 'Pending',
    invitationApprovalStatus: 'Pending',
    profileUrl: 'https://www.linkedin.com/in/first',
  } as Enrollment;
  let rows = [base, { ...base, id: 'e2', name: 'Second Person', profileUrl: undefined }];
  const page = () => ({ items: rows, total: rows.length, page: 1, pageSize: 8 });
  client.setQueryData(candidatePageKey('c1', candidatePageDefaults), page());
  api.runtime.sendMessage.mockImplementation(async ({ request }) => {
    if (request.method === 'POST') {
      rows = rows.map((row) =>
        row.id === 'e1'
          ? { ...row, approvalStatus: 'Approved', outreachStartedAt: new Date().toISOString() }
          : row,
      );
      return { ok: true, data: {} };
    }
    return { ok: true, data: page() };
  });
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        <CandidateTable
          campaign={{ id: 'c1', jobTitle: 'Developer', status: 'Active' } as Campaign}
        />
      </AppProvider>
    </QueryClientProvider>,
  );
  const firstRow = screen.getByText('First Person').closest('tr')!;
  const cells = within(firstRow).getAllByRole('cell');
  expect(within(cells[4]).getByText('Pending')).toBeTruthy();
  expect(
    within(cells[6]).getByRole('link', { name: 'Open LinkedIn profile' }).getAttribute('href'),
  ).toBe(base.profileUrl);
  await userEvent.click(screen.getByRole('checkbox', { name: 'Select Second Person' }));
  await userEvent.click(
    within(firstRow).getByRole('button', { name: 'Approve first contact for First Person' }),
  );
  await waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'talentscout:request',
      request: {
        path: '/api/campaigns/c1/outreach/start',
        method: 'POST',
        body: { enrollmentIds: ['e1'] },
      },
    }),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: 'Approve first contact for First Person' }),
    ).toBeNull(),
  );
  expect(
    screen.getByRole('button', { name: 'Approve first contact for Second Person' }),
  ).toBeTruthy();
  cleanup();
  client.clear();
});

it('shows automatic approval without requesting another manual approval', async () => {
  await i18n.changeLanguage('en');
  const { api } = fakeChrome();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const row = {
    id: 'automatic',
    candidateId: 'p1',
    name: 'Automatic Person',
    status: 'Screened',
    fitScore: 0.95,
    hasSentInitialMessage: false,
    hasSentInvitation: false,
    approvalStatus: 'Automatic',
    invitationApprovalStatus: 'Pending',
    outreachStartedAt: '2026-11-28T16:05:00Z',
    connectionState: 'ActionRequired',
    connectionRequestDelivery: 'Unknown',
  } as Enrollment;
  const page = {
    items: [row, { ...row, id: 'waiting', name: 'Waiting Person', approvalStatus: 'Pending' }],
    total: 2,
    page: 1,
    pageSize: 8,
  };
  client.setQueryData(candidatePageKey('c1', candidatePageDefaults), page);
  api.runtime.sendMessage.mockResolvedValue({ ok: true, data: page });
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        <CandidateTable
          campaign={
            {
              id: 'c1',
              jobTitle: 'Developer',
              status: 'Draft',
              autoApproveCandidates: true,
            } as Campaign
          }
        />
      </AppProvider>
    </QueryClientProvider>,
  );
  expect(screen.getByText('Auto-approved')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Approve first contact for Automatic Person' }),
  ).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Approve first contact for Waiting Person' }),
  ).toBeNull();
  expect(
    api.runtime.sendMessage.mock.calls.some(([message]) => message.request.method === 'POST'),
  ).toBe(false);
  cleanup();
  client.clear();
});
