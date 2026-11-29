// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CandidateTable } from './CandidateTable';
import { RealtimeProvider } from '../../realtime/Realtime';
import { candidatePageDefaults, candidatePageKey } from '../../api/candidatePage';
import { linkedInStatus, linkedInStatusOrder } from '../../domain/linkedinStatus';
import { fakeChrome } from '../../test/chrome';
import { aCampaign, anEnrollment, pageOf } from '../../test/fixtures';
import { jsonResponse, stubFetch } from '../../test/http';
import { createTestClient } from '../../test/queryClient';
import { demoSettings, renderWithApp, type RenderWithAppOptions } from '../../test/render';
import { waitUntil } from '../../test/wait';
import { hub } from '../../test/signalr';
import type { ApiReply, Campaign, Enrollment } from '../../domain/types';

vi.mock('@microsoft/signalr', () => import('../../test/signalr'));

const pageKey = candidatePageKey('c1', candidatePageDefaults);
const reassessButton = () =>
  screen.getByRole('button', { name: 'Reassess with AI' }) as HTMLButtonElement;

function renderTable(
  campaign: Partial<Campaign>,
  rows: Enrollment[],
  options: RenderWithAppOptions = {},
) {
  const client = createTestClient({ staleTime: Infinity });
  client.setQueryData(pageKey, pageOf(rows));
  renderWithApp(<CandidateTable campaign={aCampaign(campaign)} />, {
    client,
    router: false,
    ...options,
  });
  return client;
}

describe('reassessment', () => {
  function setup() {
    const { api } = fakeChrome();
    const { fetcher } = stubFetch(() => jsonResponse({ status: 'Screened', fitScore: 0.95 }));
    const base = anEnrollment({
      name: 'Selected Person',
      status: 'Rejected',
      fitScore: 0.5,
      assessment: 'Old result',
    });
    const rows = [
      base,
      { ...base, id: 'e2', name: 'Other Person' },
      { ...base, id: 'e3', name: 'Contacted Person', hasSentInitialMessage: true },
    ];
    api.runtime.sendMessage.mockResolvedValue({ ok: true, data: pageOf(rows) });
    renderTable({ status: 'Paused' }, rows);
    return { fetcher, user: userEvent.setup() };
  }

  it('asks for confirmation before reassessing the checked candidates', async () => {
    // Arrange
    const { fetcher, user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'Select Selected Person' }));

    // Act
    await user.click(reassessButton());

    // Assert
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('reassesses only the checked candidates after confirmation', async () => {
    // Arrange
    const { fetcher, user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'Select Selected Person' }));
    await user.click(reassessButton());

    // Act
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Reassess with AI' }),
    );

    // Assert
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(fetcher.mock.calls[0]).toEqual([
      expect.stringContaining('/api/enrollments/e1/rescreen-profile'),
      expect.objectContaining({ method: 'POST' }),
    ]);
    await waitFor(() => expect(reassessButton().disabled).toBe(false));
  });

  it('protects candidates with started outreach from reassessment', async () => {
    // Arrange
    const { user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'Select Selected Person' }));

    // Act
    await user.click(screen.getByRole('checkbox', { name: 'Select Contacted Person' }));

    // Assert
    expect(reassessButton().disabled).toBe(true);
  });
});

describe('rejected candidates', () => {
  const row = anEnrollment({
    name: 'Example Candidate',
    status: 'Rejected',
    fitScore: 0.5,
    assessment: 'Required experience not confirmed.',
  });

  function setup() {
    renderTable({ status: 'Draft' }, [row], { settings: demoSettings() });
  }

  it('translates the pending first-contact state and the page summary', () => {
    // Act
    setup();

    // Assert
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.queryByText('Ожидает')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Why rejected?' })).toBeNull();
    expect(screen.getByText('Showing 1–1 of 1')).toBeTruthy();
    expect(screen.getByText(/1 candidates/)).toBeTruthy();
  });

  it('exposes the actual rejection reason in a tooltip', async () => {
    // Arrange
    setup();

    // Act
    await userEvent.hover(screen.getByText('Did not pass screening', { selector: '.badge' }));

    // Assert
    expect(await screen.findByRole('tooltip')).toHaveProperty('textContent', row.assessment);
  });

  it('closes the rejection reason tooltip with Escape', async () => {
    // Arrange
    setup();
    await userEvent.hover(screen.getByText('Did not pass screening', { selector: '.badge' }));
    await screen.findByRole('tooltip');

    // Act
    await userEvent.keyboard('{Escape}');

    // Assert
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
  });
});

describe('first-contact approval', () => {
  const base = anEnrollment({
    name: 'First Person',
    status: 'Screened',
    fitScore: 0.9,
    profileUrl: 'https://www.linkedin.com/in/first',
  });

  function setup() {
    const { api } = fakeChrome();
    let rows = [base, { ...base, id: 'e2', name: 'Second Person', profileUrl: undefined }];
    api.runtime.sendMessage.mockImplementation(async ({ request }) => {
      if (request.method === 'POST') {
        rows = rows.map((row) =>
          row.id === 'e1'
            ? { ...row, approvalStatus: 'Approved', outreachStartedAt: new Date().toISOString() }
            : row,
        );
        return { ok: true, data: {} };
      }
      return { ok: true, data: pageOf(rows) };
    });
    renderTable({ status: 'Active' }, rows);
    return { api, firstRow: screen.getByText('First Person').closest('tr')! };
  }

  it('shows the pending approval and puts the profile link after first contact', () => {
    // Act
    const { firstRow } = setup();

    // Assert
    const cells = within(firstRow).getAllByRole('cell');
    expect(within(cells[4]).getByText('Pending')).toBeTruthy();
    expect(
      within(cells[6]).getByRole('link', { name: 'Open LinkedIn profile' }).getAttribute('href'),
    ).toBe(base.profileUrl);
  });

  it('approves the clicked row only', async () => {
    // Arrange
    const { api, firstRow } = setup();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Second Person' }));

    // Act
    await userEvent.click(
      within(firstRow).getByRole('button', { name: 'Approve first contact for First Person' }),
    );

    // Assert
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
  });
});

it('shows automatic approval without requesting another manual approval', () => {
  // Arrange
  const { api } = fakeChrome();
  const row = anEnrollment({
    id: 'automatic',
    name: 'Automatic Person',
    status: 'Screened',
    fitScore: 0.95,
    approvalStatus: 'Automatic',
    outreachStartedAt: '2026-11-28T16:05:00Z',
    connectionState: 'ActionRequired',
    connectionRequestDelivery: 'Unknown',
  });
  const rows = [
    row,
    { ...row, id: 'waiting', name: 'Waiting Person', approvalStatus: 'Pending' as const },
  ];
  api.runtime.sendMessage.mockResolvedValue({ ok: true, data: pageOf(rows) });

  // Act
  renderTable({ status: 'Draft', autoApproveCandidates: true }, rows);

  // Assert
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
});

describe('live updates', () => {
  function setup(holdFirst = false) {
    hub.reset();
    const rows: Enrollment[] = Array.from({ length: 20 }, (_, i) =>
      anEnrollment({
        id: `e${i}`,
        candidateId: `p${i}`,
        name: `Person ${String(i).padStart(2, '0')}`,
        status: 'Rejected',
        fitScore: 0.99 - i / 100,
        assessment: 'Saved assessment',
      }),
    );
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
      const sortBy = url.searchParams.get('sortBy');
      const ordered = [...rows].sort(
        (a, b) =>
          (descending ? -1 : 1) *
          (sortBy === 'Name'
            ? a.name.localeCompare(b.name)
            : sortBy === 'LinkedInStatus'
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
    const client = createTestClient({ staleTime: Infinity });
    renderWithApp(
      <RealtimeProvider>
        <CandidateTable campaign={aCampaign({ status: 'Draft' })} />
      </RealtimeProvider>,
      { client, router: false },
    );
    const lastRequest = () => requests.at(-1)!.searchParams;
    return { rows, requests, lastRequest, client, releaseOld: () => releaseOld?.() };
  }

  const candidateSort = () =>
    screen.getByRole('columnheader', { name: 'Candidate' }).getAttribute('aria-sort');

  const workspaceChanged = () => act(() => hub.emit('WorkspaceChanged'));

  async function openSecondPageSortedByName(user = userEvent.setup()) {
    await screen.findByText('Person 00');
    await user.click(screen.getByRole('button', { name: 'Candidate' }));
    await waitUntil(() => candidateSort() === 'ascending');
    await user.click(await screen.findByRole('button', { name: 'Next page' }));
    await screen.findByText('Person 08');
    return user;
  }

  it('sorts by candidate name in ascending order on the first click', async () => {
    // Arrange
    setup();
    await screen.findByText('Person 00');

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Candidate' }));

    // Assert
    await waitFor(() => expect(candidateSort()).toBe('ascending'));
  });

  it('refetches the same sorted page on SignalR updates and never prepends an out-of-page candidate', async () => {
    // Arrange
    const { rows, lastRequest } = setup();
    await openSecondPageSortedByName();
    rows.push({ ...rows[0], id: 'new', name: 'Person 99', fitScore: 1 });

    // Act
    workspaceChanged();

    // Assert
    await screen.findByText('21 candidates');
    expect(screen.queryByText('Person 99')).toBeNull();
    expect(screen.getByText('Showing 9–16 of 21')).toBeTruthy();
    expect(lastRequest().get('page')).toBe('2');
    expect(lastRequest().get('sortBy')).toBe('Name');
    expect(lastRequest().get('descending')).toBe('false');
  });

  it('moves a renamed candidate out of the current sorted page on SignalR updates', async () => {
    // Arrange
    const { rows } = setup();
    await openSecondPageSortedByName();
    rows[8].name = 'Person 00a';

    // Act
    workspaceChanged();

    // Assert
    await screen.findByText('Person 07');
    expect(screen.queryByText('Person 00a')).toBeNull();
  });

  it('returns to the first page when the sort direction changes', async () => {
    // Arrange
    const { rows, lastRequest } = setup();
    const user = await openSecondPageSortedByName();
    rows.push({ ...rows[0], id: 'new', name: 'Person 99', fitScore: 1 });
    workspaceChanged();
    await screen.findByText('21 candidates');

    // Act
    await user.click(screen.getByRole('button', { name: 'Candidate' }));

    // Assert
    await screen.findByText('Person 99');
    expect(lastRequest().get('page')).toBe('1');
    expect(lastRequest().get('descending')).toBe('true');
  });

  it('discards a pending old snapshot when a push update arrives before the first response', async () => {
    // Arrange
    const { rows, requests, client, releaseOld } = setup(true);
    await waitUntil(() => requests.length === 1);
    rows.push({ ...rows[0], id: 'latest', name: 'Latest candidate', fitScore: 1 });
    workspaceChanged();
    await screen.findByText('Latest candidate');

    // Act
    await act(async () => releaseOld());

    // Assert
    expect(screen.getByText('Latest candidate')).toBeTruthy();
    expect(client.getQueryData<{ items: Enrollment[] }>(pageKey)!.items[0].name).toBe(
      'Latest candidate',
    );
  });

  it('keeps the LinkedIn status sort and current page when SignalR changes a candidate state', async () => {
    // Arrange
    const { rows, lastRequest } = setup();
    rows.forEach((row) => {
      row.linkedInStatus = 'Pending';
    });
    await screen.findByText('Person 00');
    await userEvent.click(screen.getByRole('button', { name: 'LinkedIn status' }));
    await waitUntil(() => lastRequest().get('sortBy') === 'LinkedInStatus');
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Person 08');
    rows[8].linkedInStatus = 'Failed';

    // Act
    workspaceChanged();

    // Assert
    await screen.findByText('Person 16');
    expect(screen.queryByText('Person 08')).toBeNull();
    expect(lastRequest().get('page')).toBe('2');
    expect(lastRequest().get('sortBy')).toBe('LinkedInStatus');
  });
});
