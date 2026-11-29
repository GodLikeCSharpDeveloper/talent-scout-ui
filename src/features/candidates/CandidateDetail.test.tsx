// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CandidateDetail } from './CandidateDetail';
import { fakeChrome } from '../../test/chrome';
import { aCampaign, anEnrollment } from '../../test/fixtures';
import { stubFetch, jsonResponse } from '../../test/http';
import { renderWithApp } from '../../test/render';
import type { ApiRequest, Enrollment } from '../../domain/types';

const campaign = aCampaign({ id: 'campaign-1' });

interface Options {
  patch?: Partial<Enrollment>;
  profileUrl?: string;
  connectionNote?: string;
}

function setup({
  patch = {},
  profileUrl = 'https://www.linkedin.com/in/example',
  connectionNote,
}: Options = {}) {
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
  stubFetch(async (input, init) => {
    const url = new URL(input);
    const reply = await api.runtime.sendMessage({
      type: 'talentscout:request',
      request: {
        path: url.pathname + url.search,
        method: (init?.method ?? 'GET') as ApiRequest['method'],
        ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
      },
    });
    return reply.ok ? jsonResponse(reply.data) : jsonResponse({ detail: reply.error }, 500);
  });
  const close = vi.fn();
  renderWithApp(
    <CandidateDetail
      enrollment={anEnrollment({
        id: 'enrollment-1',
        candidateId: 'candidate-1',
        ...patch,
      })}
      campaign={campaign}
      onClose={close}
    />,
    { router: false },
  );
  const requests = () => api.runtime.sendMessage.mock.calls.map(([message]) => message.request);
  const posted = () => requests().some((request) => request.method === 'POST');
  return { requests, posted, close };
}

const contacted: Partial<Enrollment> = {
  status: 'NeedsReview',
  fitScore: 0.5,
  hasSentInitialMessage: true,
};

describe('candidate profile controls', () => {
  it('shows the saved AI connection note before a full introduction is sent', async () => {
    // Arrange
    setup({
      patch: { status: 'Screened', approvalStatus: 'Approved' },
      connectionNote: 'Hi, I have a role for you. Let us connect.',
    });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Conversation' }));

    // Assert
    expect(await screen.findByText('Hi, I have a role for you. Let us connect.')).toBeTruthy();
    expect(screen.getByText('Request sent · awaiting acceptance')).toBeTruthy();
    expect(screen.getByText('Connection note · AI')).toBeTruthy();
  });

  it('opens the real LinkedIn profile link', async () => {
    // Act
    setup({ patch: contacted });

    // Assert
    const link = await screen.findByRole('link', { name: 'Open LinkedIn profile' });
    expect(link.getAttribute('href')).toBe('https://www.linkedin.com/in/example');
  });

  it('shows the conversation with a real LinkedIn conversation link', async () => {
    // Arrange
    setup({ patch: contacted });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Conversation' }));

    // Assert
    await screen.findByText('Please tell me more.');
    expect(
      screen.getByRole('link', { name: 'Open LinkedIn conversation' }).getAttribute('href'),
    ).toBe('https://www.linkedin.com/messaging/thread/example');
  });

  it('switches tabs without closing the dialog', async () => {
    // Arrange
    const { close } = setup({ patch: contacted });
    await userEvent.click(screen.getByRole('button', { name: 'Conversation' }));
    await screen.findByText('Please tell me more.');

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Profile and assessment' }));

    // Assert
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save decision' })).toBeTruthy();
  });

  it('asks for confirmation before running the screening endpoint', async () => {
    // Arrange
    const { posted } = setup();
    await screen.findByRole('link', { name: 'Open LinkedIn profile' });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Screen profile' }));

    // Assert
    expect(posted()).toBe(false);
  });

  it('runs the existing screening endpoint after explicit confirmation', async () => {
    // Arrange
    const { requests } = setup();
    await screen.findByRole('link', { name: 'Open LinkedIn profile' });
    await userEvent.click(screen.getByRole('button', { name: 'Screen profile' }));

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    // Assert
    await waitFor(() =>
      expect(
        requests().some(
          (request) =>
            request.path === '/api/enrollments/enrollment-1/screen-profile' &&
            request.method === 'POST',
        ),
      ).toBe(true),
    );
  });

  it('explains a rejected profile with a passing score without overriding the server decision', () => {
    // Act
    const { posted } = setup({
      patch: {
        status: 'Rejected',
        fitScore: 0.5,
        assessment: 'Required experience not confirmed.',
      },
    });

    // Assert
    expect(screen.getByText('Meets score threshold', { exact: false })).toBeTruthy();
    expect(screen.getByText(/The saved screening was rejected/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve outreach' })).toBeNull();
    expect(posted()).toBe(false);
  });

  it('reports a missing profile URL instead of presenting a nonfunctional link', async () => {
    // Act
    setup({ profileUrl: '' });

    // Assert
    await screen.findByText('Profile URL not provided by LinkedIn.');
    expect(screen.queryByRole('link', { name: 'Open LinkedIn profile' })).toBeNull();
  });

  it('does not submit a changed review decision until Save is pressed', async () => {
    // Arrange
    const { posted } = setup({ patch: contacted });

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Not interested' }));

    // Assert
    expect(posted()).toBe(false);
  });

  it('submits the chosen review decision when Save is pressed', async () => {
    // Arrange
    const { requests } = setup({ patch: contacted });
    await userEvent.click(screen.getByRole('button', { name: 'Not interested' }));
    await userEvent.type(
      screen.getByPlaceholderText('Explain this decision for the campaign history'),
      'Candidate declined.',
    );

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Save decision' }));

    // Assert
    await waitFor(() =>
      expect(
        requests().some(
          (request) =>
            request.path.endsWith('/review') &&
            (request.body as { decision: string }).decision === 'NotInterested',
        ),
      ).toBe(true),
    );
  });
});
