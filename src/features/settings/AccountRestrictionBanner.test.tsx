// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { AccountRestrictionBanner } from './AccountRestrictionBanner';
import { createTestClient } from '../../test/queryClient';
import { renderWithApp } from '../../test/render';
import type { Integration } from '../../domain/types';

function renderRestriction(scope: NonNullable<Integration['accountRestriction']>['scope']) {
  const client = createTestClient({ staleTime: Infinity });
  client.setQueryData(['integration'], {
    configured: true,
    accountRestriction: {
      scope,
      code: 'provider_limit',
      reason: 'Provider reason',
      retryAt: scope === 'Account' ? null : '2099-12-01T10:00:00Z',
    },
  });
  renderWithApp(<AccountRestrictionBanner />, { client, router: false });
  return screen.getByRole('alert').textContent;
}

it('distinguishes an invitation restriction from a message ban and explains the retry time', () => {
  // Act
  const text = renderRestriction('Invitations');

  // Assert
  expect(text).toContain('LinkedIn temporarily blocks connection requests.');
  expect(text).toContain('Next allowed check');
  expect(screen.queryByText('LinkedIn temporarily blocks outgoing messages.')).toBeNull();
});

it('explains the disconnected account and how to restore it', () => {
  // Act
  const text = renderRestriction('Account');

  // Assert
  expect(text).toContain('LinkedIn account is disconnected or needs attention.');
  expect(text).toContain('Reconnect or check the account in Unipile.');
});
