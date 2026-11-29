// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FailedAttempt } from './FailedAttempt';
import { fakeChrome } from '../../test/chrome';
import { stubJsonFetch } from '../../test/http';
import { renderWithApp } from '../../test/render';
import type { Enrollment } from '../../domain/types';

const recordedFailure = {
  lastFailedAttemptAt: '2026-11-26T20:13:17Z',
  nextContactAt: '2099-11-27T02:13:17Z',
} as Enrollment;

const uncertainDelivery = {
  id: 'e2',
  name: 'Selected Person',
  connectionRequestDelivery: 'Unknown',
  retryRequiresConfirmation: true,
} as Enrollment;

function renderUncertainDelivery() {
  fakeChrome();
  const { fetcher } = stubJsonFetch({ outcome: 'Processed' });
  renderWithApp(<FailedAttempt enrollment={uncertainDelivery} />, { router: false });
  return fetcher;
}

const retryButton = () =>
  screen.getByRole('button', { name: 'Synchronize and retry' }) as HTMLButtonElement;

it('keeps failure and next-attempt details out of the visible text', () => {
  // Act
  render(<FailedAttempt enrollment={recordedFailure} />);

  // Assert
  expect(screen.getByRole('button', { name: 'Previous attempt failed' })).toBeTruthy();
  expect(screen.queryByText(/Previous attempt failed:/)).toBeNull();
  expect(screen.queryByRole('tooltip')).toBeNull();
});

it('shows failure and next-attempt details in an icon tooltip', async () => {
  // Arrange
  render(<FailedAttempt enrollment={recordedFailure} />);

  // Act
  await userEvent.hover(screen.getByRole('button', { name: 'Previous attempt failed' }));

  // Assert
  const tooltip = await screen.findByRole('tooltip');
  expect(tooltip.textContent).toContain('Previous attempt failed:');
  expect(tooltip.textContent).toContain('Next attempt:');
});

it('does not show an error icon without an actual recorded failure', () => {
  // Act
  render(<FailedAttempt enrollment={{ nextContactAt: '2099-11-27T02:13:17Z' } as Enrollment} />);

  // Assert
  expect(screen.queryByRole('button')).toBeNull();
});

it('does not show a failure for a request that is no longer active', () => {
  // Act
  render(
    <FailedAttempt
      enrollment={
        {
          id: 'withdrawn',
          connectionState: 'Inactive',
          connectionRequestDelivery: 'Sent',
          lastFailedAttemptAt: '2026-11-26T20:13:17Z',
          nextContactAt: '2099-11-27T02:13:17Z',
        } as Enrollment
      }
    />,
  );

  // Assert
  expect(screen.queryByRole('button', { name: 'Previous attempt failed' })).toBeNull();
});

it('keeps the retry of an uncertain delivery disabled until it is confirmed', async () => {
  // Arrange
  const fetcher = renderUncertainDelivery();

  // Act
  await userEvent.click(screen.getByRole('button', { name: 'Previous attempt failed' }));

  // Assert
  expect(retryButton().disabled).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
});

it('retries only the chosen candidate after the uncertain delivery is confirmed', async () => {
  // Arrange
  const fetcher = renderUncertainDelivery();
  await userEvent.click(screen.getByRole('button', { name: 'Previous attempt failed' }));
  await userEvent.click(screen.getByRole('checkbox'));

  // Act
  await userEvent.click(retryButton());

  // Assert
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(fetcher.mock.calls[0]).toEqual([
    expect.stringContaining('/api/enrollments/e2/linkedin/retry'),
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ confirmNotSent: true }) }),
  ]);
});
