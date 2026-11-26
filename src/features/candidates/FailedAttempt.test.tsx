// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FailedAttempt } from './FailedAttempt';
import { i18n } from '../../i18n';
import type { Enrollment } from '../../domain/types';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows failure and next-attempt details only in an icon tooltip', async () => {
  await i18n.changeLanguage('en');
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  render(
    <FailedAttempt
      enrollment={
        {
          lastFailedAttemptAt: '2026-11-26T20:13:17Z',
          nextContactAt: '2099-11-27T02:13:17Z',
        } as Enrollment
      }
    />,
  );
  expect(screen.queryByText(/Previous attempt failed:/)).toBeNull();
  expect(screen.queryByRole('tooltip')).toBeNull();
  await userEvent.hover(screen.getByRole('button', { name: 'Previous attempt failed' }));
  const tooltip = await screen.findByRole('tooltip');
  expect(tooltip.textContent).toContain('Previous attempt failed:');
  expect(tooltip.textContent).toContain('Next attempt:');
});

it('does not show an error icon without an actual recorded failure', () => {
  render(<FailedAttempt enrollment={{ nextContactAt: '2099-11-27T02:13:17Z' } as Enrollment} />);
  expect(screen.queryByRole('button')).toBeNull();
});
