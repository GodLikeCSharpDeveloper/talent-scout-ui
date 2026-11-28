import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CreateCampaignModal } from './CreateCampaign';
import { AppProvider } from '../../app/context';
import { i18n } from '../../i18n';
import { fakeChrome } from '../../test/chrome';
import type { Campaign } from '../../domain/types';
let client: QueryClient;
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
  client?.clear();
  vi.unstubAllGlobals();
});
it('selects a LinkedIn location ID and submits a prefilled campaign edit with PUT', async () => {
  const { api } = fakeChrome();
  const campaign: Campaign = {
    id: 'campaign-1',
    name: 'Original',
    jobTitle: 'Developer',
    description: 'Build APIs',
    requirements: 'C#',
    systemPrompt: 'Be concise',
    searchQuery: 'C#',
    location: 'Europe',
    locationId: 'old-id',
    recruiter: 'Recruiter',
    interviewUrl: 'https://calendly.com/example',
    minimumFitScore: 0.4,
    autoApproveCandidates: false,
    autoApproveInterviewInvitations: false,
    status: 'Paused',
    createdAt: '2026-11-26T10:00:00Z',
  };
  api.runtime.sendMessage.mockImplementation(async ({ request }) => ({
    ok: true,
    data: request.path.startsWith('/api/integrations/linkedin/locations')
      ? [{ id: 'kyiv-id', name: 'Kyiv, Ukraine' }]
      : request.path === '/api/connections'
        ? {
            linkedInAvailable: true,
            calendlyAvailable: true,
            connections: [
              { id: 'sender-1', provider: 'LinkedIn', name: 'First sender', status: 'Connected' },
              { id: 'sender-2', provider: 'LinkedIn', name: 'Second sender', status: 'Connected' },
              { id: 'calendar-1', provider: 'Calendly', name: 'Calendar', status: 'Connected' },
            ],
          }
        : campaign,
  }));
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const close = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <AppProvider
        initial={{ mode: 'live', baseUrl: 'http://localhost:5262', apiKey: 'a'.repeat(32) }}
      >
        <MemoryRouter>
          <CreateCampaignModal campaign={campaign} onClose={close} />
        </MemoryRouter>
      </AppProvider>
    </QueryClientProvider>,
  );
  const location = screen.getByRole('combobox', { name: 'Location' });
  await screen.findByRole('option', { name: 'Second sender' });
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'LinkedIn account' }),
    'sender-2',
  );
  expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('40');
  await userEvent.clear(location);
  await userEvent.type(location, 'Kyiv');
  await userEvent.click(await screen.findByRole('option', { name: 'Kyiv, Ukraine' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save campaign' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  const write = api.runtime.sendMessage.mock.calls.find(
    ([message]) => message.request.method === 'PUT',
  )![0].request;
  expect(write.path).toBe('/api/campaigns/campaign-1');
  expect(write.body).toMatchObject({
    name: 'Original',
    location: 'Kyiv, Ukraine',
    locationId: 'kyiv-id',
    minimumFitScore: 0.4,
    systemPrompt: 'Be concise',
    linkedInConnectionId: 'sender-2',
    calendlyConnectionId: 'calendar-1',
  });
  expect(
    api.runtime.sendMessage.mock.calls.some(
      ([m]) =>
        m.request.path.includes('locations?') && m.request.path.includes('connectionId=sender-2'),
    ),
  ).toBe(true);
});
