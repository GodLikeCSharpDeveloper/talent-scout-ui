import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from '../../app/context';
import { AccountRestrictionBanner } from './AccountRestrictionBanner';
import { i18n } from '../../i18n';

let client: QueryClient;
beforeEach(async () => {
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});
function setup(scope: string) {
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['integration'], {
    configured: true,
    accountRestriction: {
      scope,
      code: 'provider_limit',
      reason: 'Provider reason',
      retryAt: scope === 'Account' ? null : '2099-12-01T10:00:00Z',
    },
  });
  render(
    <QueryClientProvider client={client}>
      <AppProvider initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'test-key' }}>
        <AccountRestrictionBanner />
      </AppProvider>
    </QueryClientProvider>,
  );
}
it('distinguishes an invitation restriction from a message ban and explains the retry time', () => {
  setup('Invitations');
  expect(screen.getByRole('alert').textContent).toContain(
    'LinkedIn temporarily blocks connection requests.',
  );
  expect(screen.getByRole('alert').textContent).toContain('Next allowed check');
  expect(screen.queryByText('LinkedIn temporarily blocks outgoing messages.')).toBeNull();
});
it('explains the disconnected account and how to restore it', () => {
  setup('Account');
  expect(screen.getByRole('alert').textContent).toContain(
    'LinkedIn account is disconnected or needs attention.',
  );
  expect(screen.getByRole('alert').textContent).toContain(
    'Reconnect or check the account in Unipile.',
  );
});
