import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from '../../app/context';
import { LinkedInStatusCell, LinkedInLinks } from './CandidateLinks';
import { FailedAttempt } from './FailedAttempt';
import { i18n } from '../../i18n';
import { fakeChrome } from '../../test/chrome';
import type { Enrollment } from '../../domain/types';
import type { ReactNode } from 'react';

let client: QueryClient;
beforeEach(async () => {
  await i18n.changeLanguage('en');
  fakeChrome();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  client?.clear();
  vi.unstubAllGlobals();
});
function setup(children: ReactNode) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const fetch = vi.fn(
    async () => new Response(JSON.stringify({ outcome: 'Processed' }), { status: 200 }),
  );
  vi.stubGlobal('fetch', fetch);
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        {children}
      </AppProvider>
    </QueryClientProvider>,
  );
  return fetch;
}

it('provides profile and pending-request links and synchronizes only the chosen candidate', async () => {
  const row = {
    id: 'e1',
    profileUrl: 'https://www.linkedin.com/in/person',
    connectionState: 'Pending',
    connectionRequestDelivery: 'Sent',
    providerChatId: 'urn:li:msg_conversation:chat-1',
  } as Enrollment;
  const fetch = setup(
    <>
      <LinkedInStatusCell enrollment={row} />
      <LinkedInLinks enrollment={row} />
    </>,
  );
  expect(screen.getByRole('link', { name: 'Open LinkedIn profile' }).getAttribute('href')).toBe(
    row.profileUrl,
  );
  expect(
    screen.getByRole('link', { name: 'Open sent connection requests' }).getAttribute('href'),
  ).toContain('/invitation-manager/sent/');
  expect(screen.getByRole('link', { name: 'Open LinkedIn conversation' })).toBeTruthy();
  const sync = screen.getByRole('button', { name: 'Synchronize LinkedIn' });
  await userEvent.hover(sync);
  expect((await screen.findByRole('tooltip')).textContent).toContain(
    'Changed something on LinkedIn?',
  );
  expect(fetch).not.toHaveBeenCalled();
  await userEvent.click(sync);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(fetch.mock.calls[0]).toEqual([
    expect.stringContaining('/api/enrollments/e1/linkedin/sync'),
    expect.objectContaining({ method: 'POST' }),
  ]);
});

it('requires explicit confirmation for an uncertain delivery before candidate-specific retry', async () => {
  const fetch = setup(
    <FailedAttempt
      enrollment={
        {
          id: 'e2',
          name: 'Selected Person',
          connectionRequestDelivery: 'Unknown',
          retryRequiresConfirmation: true,
        } as Enrollment
      }
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Previous attempt failed' }));
  const retry = screen.getByRole('button', { name: 'Synchronize and retry' }) as HTMLButtonElement;
  expect(retry.disabled).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.click(retry);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(fetch.mock.calls[0]).toEqual([
    expect.stringContaining('/api/enrollments/e2/linkedin/retry'),
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ confirmNotSent: true }) }),
  ]);
});

it('shows a verified chat link after connection acceptance instead of linking an accepted request in the pending list', () => {
  setup(
    <LinkedInLinks
      enrollment={
        {
          id: 'e3',
          connectionState: 'Connected',
          connectionRequestDelivery: 'Sent',
          providerChatId: 'urn:li:msg_conversation:chat-1',
        } as Enrollment
      }
    />,
  );
  expect(
    screen.getByRole('link', { name: 'Open LinkedIn conversation' }).getAttribute('href'),
  ).toBe('https://www.linkedin.com/messaging/thread/chat-1/');
  expect(screen.queryByRole('link', { name: 'Open sent connection requests' })).toBeNull();
});

it('shows a manually withdrawn request as inactive without a failure or retry prompt', async () => {
  const row = {
    id: 'withdrawn',
    connectionState: 'Inactive',
    connectionRequestDelivery: 'Sent',
    lastFailedAttemptAt: '2026-11-26T20:13:17Z',
    nextContactAt: '2099-11-27T02:13:17Z',
  } as Enrollment;
  const fetch = setup(
    <>
      <FailedAttempt enrollment={row} />
      <LinkedInStatusCell enrollment={row} />
      <LinkedInLinks enrollment={row} />
    </>,
  );
  expect(screen.queryByRole('button', { name: 'Previous attempt failed' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Open sent connection requests' })).toBeNull();
  const status = screen.getByRole('img', {
    name: 'Request is no longer active. No automatic resend.',
  });
  expect(status.className).toContain('tone-muted');
  expect(status.textContent).toBe('Inactive');
  await userEvent.hover(status);
  expect((await screen.findByRole('tooltip')).textContent).toBe(
    'Request is no longer active. No automatic resend.',
  );
  expect(fetch).not.toHaveBeenCalled();
});

it('blocks retry controls for a declined invitation and explains who declined it', async () => {
  setup(
    <LinkedInStatusCell
      enrollment={
        {
          id: 'declined',
          connectionState: 'Declined',
          connectionRequestDelivery: 'Sent',
        } as Enrollment
      }
    />,
  );
  expect(screen.queryByRole('button', { name: 'Resend' })).toBeNull();
  const status = screen.getByRole('img', {
    name: 'Candidate declined the request. Resending is blocked.',
  });
  expect(status.textContent).toBe('Declined');
  expect(status.className).toContain('tone-danger');
  await userEvent.hover(status);
  expect((await screen.findByRole('tooltip')).textContent).toContain('Candidate declined');
});

it('resends our withdrawn invitation only after an explicit click', async () => {
  const fetch = setup(
    <LinkedInStatusCell
      enrollment={
        {
          id: 'withdrawn',
          connectionState: 'Withdrawn',
          connectionRequestDelivery: 'Sent',
        } as Enrollment
      }
    />,
  );
  expect(screen.getByText('Withdrawn')).toBeTruthy();
  expect(fetch).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Resend' }));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(fetch.mock.calls[0]).toEqual([
    expect.stringContaining('/api/enrollments/withdrawn/linkedin/retry'),
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ confirmNotSent: false }) }),
  ]);
});

it('shows the sent interview link separately from a confirmed booking and displays the booked time', () => {
  setup(
    <>
      <LinkedInStatusCell enrollment={{ id: 'link', hasSentInvitation: true } as Enrollment} />
      <LinkedInStatusCell
        enrollment={
          {
            id: 'booked',
            status: 'InterviewBooked',
            interviewStartsAt: '2026-12-01T10:00:00Z',
          } as Enrollment
        }
      />
    </>,
  );
  expect(screen.getByText('Interview link sent')).toBeTruthy();
  expect(screen.getByText('Interview booked')).toBeTruthy();
  expect(screen.getByText(/1 Dec/)).toBeTruthy();
});
