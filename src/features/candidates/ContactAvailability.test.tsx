// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from '../../app/context';
import { fakeChrome } from '../../test/chrome';
import { i18n } from '../../i18n';
import { ContactAvailability } from './ContactAvailability';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it.each([
  [
    { canMessage: false, connected: false, invitationPending: false },
    'After approval: AI connection note',
  ],
  [{ canMessage: false, connected: false, invitationPending: true }, 'Connection request sent.'],
  [{ canMessage: true, connected: false, invitationPending: false }, 'InMail enabled'],
  [
    {
      canMessage: false,
      connected: false,
      invitationPending: false,
      connectionRequestDelivery: 'Unknown',
    },
    'No automatic resend',
  ],
] as const)('automatically checks messaging availability and explains %j', async (state, text) => {
  await i18n.changeLanguage('en');
  const { api } = fakeChrome();
  api.runtime.sendMessage.mockResolvedValue({ ok: true, data: state });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        <ContactAvailability id="e1" />
        <ContactAvailability id="e1" />
      </AppProvider>
    </QueryClientProvider>,
  );
  expect(await screen.findAllByRole('img', { name: new RegExp(text) })).toHaveLength(2);
  expect(screen.queryByText(new RegExp(text))).toBeNull();
  // Two consumers share one check; automatic checking never sends an invitation or message.
  expect(api.runtime.sendMessage).toHaveBeenCalledTimes(1);
  expect(api.runtime.sendMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      request: expect.objectContaining({
        path: '/api/enrollments/e1/linkedin/contact-status',
        method: 'GET',
      }),
    }),
  );
  cleanup();
  client.clear();
});
