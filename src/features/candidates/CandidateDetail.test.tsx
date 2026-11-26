// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CandidateDetail } from './CandidateDetail';
import { AppProvider } from '../../app/context';
import { fakeChrome } from '../../test/chrome';
import { i18n } from '../../i18n';
import type { Campaign, Enrollment } from '../../domain/types';

const clients: QueryClient[] = [];
const campaign: Campaign = {
  id: 'campaign-1',
  name: 'Backend',
  jobTitle: 'Developer',
  description: 'Backend role',
  requirements: 'C#',
  systemPrompt: '',
  searchQuery: 'C#',
  location: 'Europe',
  recruiter: 'Recruiter',
  interviewUrl: '',
  minimumFitScore: 0.4,
  autoApproveCandidates: false,
  autoApproveInterviewInvitations: false,
  status: 'Active',
  createdAt: '2026-11-26T10:00:00Z',
};
const enrollment: Enrollment = {
  id: 'enrollment-1',
  candidateId: 'candidate-1',
  name: 'Test Person',
  status: 'Found',
  fitScore: null,
  assessment: null,
  hasSentInitialMessage: false,
  hasSentInvitation: false,
  approvalStatus: 'Pending',
  invitationApprovalStatus: 'Pending',
};
beforeEach(async () => {
  await i18n.changeLanguage('en');
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
  vi.unstubAllGlobals();
});
function setup(
  patch: Partial<Enrollment> = {},
  profileUrl = 'https://www.linkedin.com/in/example',
  connectionNote?: string,
) {
  const { api } = fakeChrome();
  api.runtime.sendMessage.mockImplementation(async ({ request }) => {
    if (request.path.startsWith('/api/candidates/'))
      return {
        ok: true,
        data: {
          id: 'candidate-1',
          name: 'Test Person',
          headline: 'Developer',
          experience: 'C# developer',
          location: 'Europe',
          profileUrl,
        },
      };
    if (request.path.endsWith('/linkedin/conversation'))
      return {
        ok: true,
        data: {
          conversationUrl: 'https://www.linkedin.com/messaging/thread/example',
          connectionRequestDelivery: 'Sent',
          connectionNote,
        },
      };
    if (request.path.split('?')[0].endsWith('/messages'))
      return {
        ok: true,
        data: [
          {
            id: 'message-1',
            enrollmentId: 'enrollment-1',
            kind: 'Reply',
            content: 'Please tell me more.',
            delivery: 'Received',
            analysis: null,
            confidence: null,
            createdAt: '2026-11-26T12:00:00Z',
          },
        ],
      };
    return { ok: true, data: {} };
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      const reply = await api.runtime.sendMessage({
        type: 'talentscout:request',
        request: {
          path: url.pathname + url.search,
          method: (init?.method ?? 'GET') as 'GET' | 'POST' | 'PUT',
          ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
        },
      });
      return new Response(JSON.stringify(reply.ok ? reply.data : { detail: reply.error }), {
        status: reply.ok ? 200 : 500,
      });
    }),
  );
  const client = new QueryClient({
    // Both background and tab transports are exercised without real network calls.
    defaultOptions: {
      queries: { retry: false, refetchInterval: false },
      mutations: { retry: false },
    },
  });
  clients.push(client);
  const close = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        <CandidateDetail
          enrollment={{ ...enrollment, ...patch }}
          campaign={campaign}
          onClose={close}
        />
      </AppProvider>
    </QueryClientProvider>,
  );
  return { api, close };
}
describe('candidate profile controls', () => {
  it('shows the saved AI connection note before a full introduction is sent', async () => {
    setup(
      { status: 'Screened', approvalStatus: 'Approved' },
      undefined,
      'Hi, I have a role for you. Let us connect.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Conversation' }));
    expect(await screen.findByText('Hi, I have a role for you. Let us connect.')).toBeTruthy();
    expect(screen.getByText('Request sent · awaiting acceptance')).toBeTruthy();
    expect(screen.getByText('Connection note · AI')).toBeTruthy();
  });
  it('opens real profile/conversation links and switches tabs without closing the dialog', async () => {
    const { close } = setup({ status: 'NeedsReview', fitScore: 0.5, hasSentInitialMessage: true });
    const link = await screen.findByRole('link', { name: 'Open LinkedIn profile' });
    expect(link.getAttribute('href')).toBe('https://www.linkedin.com/in/example');
    await userEvent.click(screen.getByRole('button', { name: 'Conversation' }));
    await screen.findByText('Please tell me more.');
    expect(
      screen.getByRole('link', { name: 'Open LinkedIn conversation' }).getAttribute('href'),
    ).toBe('https://www.linkedin.com/messaging/thread/example');
    await userEvent.click(screen.getByRole('button', { name: 'Profile and assessment' }));
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save decision' })).toBeTruthy();
  });
  it('runs the existing screening endpoint only after explicit confirmation', async () => {
    const { api } = setup();
    await screen.findByRole('link', { name: 'Open LinkedIn profile' });
    await userEvent.click(screen.getByRole('button', { name: 'Screen profile' }));
    expect(api.runtime.sendMessage.mock.calls.some(([m]) => m.request.method === 'POST')).toBe(
      false,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(
        api.runtime.sendMessage.mock.calls.some(
          ([m]) =>
            m.request.path === '/api/enrollments/enrollment-1/screen-profile' &&
            m.request.method === 'POST',
        ),
      ).toBe(true),
    );
  });
  it('explains a rejected profile with a passing score without overriding the server decision', async () => {
    const { api } = setup({
      status: 'Rejected',
      fitScore: 0.5,
      assessment: 'Required experience not confirmed.',
    });
    expect(screen.getByText('Meets score threshold', { exact: false })).toBeTruthy();
    expect(screen.getByText(/The saved screening was rejected/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve outreach' })).toBeNull();
    expect(api.runtime.sendMessage.mock.calls.some(([m]) => m.request.method === 'POST')).toBe(
      false,
    );
  });
  it('reports a missing profile URL instead of presenting a nonfunctional link', async () => {
    setup({}, '');
    await screen.findByText('Profile URL not provided by LinkedIn.');
    expect(screen.queryByRole('link', { name: 'Open LinkedIn profile' })).toBeNull();
  });
  it('changing the review decision does not submit until Save is pressed', async () => {
    const { api } = setup({ status: 'NeedsReview', fitScore: 0.5, hasSentInitialMessage: true });
    await userEvent.click(screen.getByRole('button', { name: 'Not interested' }));
    expect(api.runtime.sendMessage.mock.calls.some(([m]) => m.request.method === 'POST')).toBe(
      false,
    );
    await userEvent.type(
      screen.getByPlaceholderText('Explain this decision for the campaign history'),
      'Candidate declined.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save decision' }));
    await waitFor(() =>
      expect(
        api.runtime.sendMessage.mock.calls.some(
          ([m]) =>
            m.request.path.endsWith('/review') &&
            (m.request.body as { decision: string }).decision === 'NotInterested',
        ),
      ).toBe(true),
    );
  });
});
