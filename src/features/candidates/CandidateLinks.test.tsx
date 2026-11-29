// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { LinkedInLinks, LinkedInStatusCell } from './CandidateLinks';
import { fakeChrome } from '../../test/chrome';
import { stubJsonFetch } from '../../test/http';
import { renderWithApp } from '../../test/render';
import type { Enrollment } from '../../domain/types';

function setup(ui: ReactElement) {
  fakeChrome();
  const { fetcher } = stubJsonFetch({ outcome: 'Processed' });
  renderWithApp(ui, { router: false });
  return fetcher;
}

const pending = {
  id: 'e1',
  profileUrl: 'https://www.linkedin.com/in/person',
  connectionState: 'Pending',
  connectionRequestDelivery: 'Sent',
  providerChatId: 'urn:li:msg_conversation:chat-1',
} as Enrollment;

const inactive = {
  id: 'withdrawn',
  connectionState: 'Inactive',
  connectionRequestDelivery: 'Sent',
  lastFailedAttemptAt: '2026-11-26T20:13:17Z',
  nextContactAt: '2099-11-27T02:13:17Z',
} as Enrollment;

const declined = {
  id: 'declined',
  connectionState: 'Declined',
  connectionRequestDelivery: 'Sent',
} as Enrollment;

const withdrawn = {
  id: 'withdrawn',
  connectionState: 'Withdrawn',
  connectionRequestDelivery: 'Sent',
} as Enrollment;

describe('LinkedInLinks', () => {
  it('provides profile, pending-request and conversation links', () => {
    // Act
    setup(<LinkedInLinks enrollment={pending} />);

    // Assert
    expect(screen.getByRole('link', { name: 'Open LinkedIn profile' }).getAttribute('href')).toBe(
      pending.profileUrl,
    );
    expect(
      screen.getByRole('link', { name: 'Open sent connection requests' }).getAttribute('href'),
    ).toContain('/invitation-manager/sent/');
    expect(screen.getByRole('link', { name: 'Open LinkedIn conversation' })).toBeTruthy();
  });

  it('shows a verified chat link after connection acceptance instead of linking an accepted request in the pending list', () => {
    // Act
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

    // Assert
    expect(
      screen.getByRole('link', { name: 'Open LinkedIn conversation' }).getAttribute('href'),
    ).toBe('https://www.linkedin.com/messaging/thread/chat-1/');
    expect(screen.queryByRole('link', { name: 'Open sent connection requests' })).toBeNull();
  });

  it('does not link a request that is no longer active to the pending list', () => {
    // Act
    setup(<LinkedInLinks enrollment={inactive} />);

    // Assert
    expect(screen.queryByRole('link', { name: 'Open sent connection requests' })).toBeNull();
  });
});

describe('LinkedInStatusCell', () => {
  it('explains manual synchronization without synchronizing on hover', async () => {
    // Arrange
    const fetcher = setup(<LinkedInStatusCell enrollment={pending} />);

    // Act
    await userEvent.hover(screen.getByRole('button', { name: 'Synchronize LinkedIn' }));

    // Assert
    expect((await screen.findByRole('tooltip')).textContent).toContain(
      'Changed something on LinkedIn?',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('synchronizes only the chosen candidate', async () => {
    // Arrange
    const fetcher = setup(<LinkedInStatusCell enrollment={pending} />);

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Synchronize LinkedIn' }));

    // Assert
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(fetcher.mock.calls[0]).toEqual([
      expect.stringContaining('/api/enrollments/e1/linkedin/sync'),
      expect.objectContaining({ method: 'POST' }),
    ]);
  });

  it('shows a manually withdrawn request as inactive without a failure or retry prompt', () => {
    // Act
    const fetcher = setup(<LinkedInStatusCell enrollment={inactive} />);

    // Assert
    const status = screen.getByRole('img', {
      name: 'Request is no longer active. No automatic resend.',
    });
    expect(status.className).toContain('tone-muted');
    expect(status.textContent).toBe('Inactive');
    expect(screen.queryByRole('button', { name: 'Previous attempt failed' })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('explains an inactive request in a tooltip', async () => {
    // Arrange
    setup(<LinkedInStatusCell enrollment={inactive} />);

    // Act
    await userEvent.hover(
      screen.getByRole('img', { name: 'Request is no longer active. No automatic resend.' }),
    );

    // Assert
    expect((await screen.findByRole('tooltip')).textContent).toBe(
      'Request is no longer active. No automatic resend.',
    );
  });

  it('blocks retry controls for a declined invitation', () => {
    // Act
    setup(<LinkedInStatusCell enrollment={declined} />);

    // Assert
    expect(screen.queryByRole('button', { name: 'Resend' })).toBeNull();
    const status = screen.getByRole('img', {
      name: 'Candidate declined the request. Resending is blocked.',
    });
    expect(status.textContent).toBe('Declined');
    expect(status.className).toContain('tone-danger');
  });

  it('explains who declined the invitation in a tooltip', async () => {
    // Arrange
    setup(<LinkedInStatusCell enrollment={declined} />);

    // Act
    await userEvent.hover(
      screen.getByRole('img', { name: 'Candidate declined the request. Resending is blocked.' }),
    );

    // Assert
    expect((await screen.findByRole('tooltip')).textContent).toContain('Candidate declined');
  });

  it('shows our withdrawn invitation without resending it automatically', () => {
    // Act
    const fetcher = setup(<LinkedInStatusCell enrollment={withdrawn} />);

    // Assert
    expect(screen.getByText('Withdrawn')).toBeTruthy();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('resends our withdrawn invitation after an explicit click', async () => {
    // Arrange
    const fetcher = setup(<LinkedInStatusCell enrollment={withdrawn} />);

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Resend' }));

    // Assert
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(fetcher.mock.calls[0]).toEqual([
      expect.stringContaining('/api/enrollments/withdrawn/linkedin/retry'),
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ confirmNotSent: false }) }),
    ]);
  });

  it('shows the sent interview link separately from a confirmed booking and displays the booked time', () => {
    // Act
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

    // Assert
    expect(screen.getByText('Interview link sent')).toBeTruthy();
    expect(screen.getByText('Interview booked')).toBeTruthy();
    expect(screen.getByText(/1 Dec/)).toBeTruthy();
  });
});
