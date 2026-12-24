// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateCampaignModal } from './CreateCampaign';
import { fakeChrome } from '../../test/chrome';
import { aCampaign, aConnection, connectionsOf } from '../../test/fixtures';
import { renderWithApp } from '../../test/render';
import type { ApiRequest } from '../../domain/types';

const campaign = aCampaign({
  id: 'campaign-1',
  name: 'Original',
  description: 'Build APIs',
  systemPrompt: 'Be concise',
  locationId: 'old-id',
  interviewUrl: 'https://calendly.com/example',
  status: 'Paused',
});

const calendar = aConnection({ id: 'calendar-1', provider: 'Calendly', name: 'Calendar' });

function setup(edited = campaign, calendars = [calendar]) {
  const { api } = fakeChrome();
  api.runtime.sendMessage.mockImplementation(async ({ request }) => ({
    ok: true,
    data: request.path.startsWith('/api/integrations/linkedin/locations')
      ? [{ id: 'kyiv-id', name: 'Kyiv, Ukraine' }]
      : request.path === '/api/connections'
        ? connectionsOf(
            aConnection({ id: 'sender-1', name: 'First sender' }),
            aConnection({ id: 'sender-2', name: 'Second sender' }),
            ...calendars,
          )
        : edited,
  }));
  const close = vi.fn();
  renderWithApp(<CreateCampaignModal campaign={edited} onClose={close} />);
  const requests = () => api.runtime.sendMessage.mock.calls.map(([message]) => message.request);
  return { close, requests };
}

async function chooseSecondSenderAndKyiv() {
  await userEvent.click(screen.getByRole('combobox', { name: 'LinkedIn account' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Second sender' }));
  const location = screen.getByRole('combobox', { name: 'Location' });
  await userEvent.clear(location);
  await userEvent.type(location, 'Kyiv');
  await userEvent.click(await screen.findByRole('option', { name: 'Kyiv, Ukraine' }));
}

it('prefills the minimum fit score of the edited campaign', async () => {
  // Arrange
  setup();

  // Act
  const score = screen.getByRole('spinbutton') as HTMLInputElement;

  // Assert
  expect(score.value).toBe('40');
});

it('searches locations through the selected LinkedIn account', async () => {
  // Arrange
  const { requests } = setup();

  // Act
  await chooseSecondSenderAndKyiv();

  // Assert
  expect(
    requests().some(
      (request: ApiRequest) =>
        request.path.includes('locations?') && request.path.includes('connectionId=sender-2'),
    ),
  ).toBe(true);
});

it('submits a prefilled campaign edit with the chosen location ID using PUT', async () => {
  // Arrange
  const { close, requests } = setup();
  await chooseSecondSenderAndKyiv();

  // Act
  await userEvent.click(screen.getByRole('button', { name: 'Save campaign' }));

  // Assert
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  const write = requests().find((request: ApiRequest) => request.method === 'PUT')!;
  expect(write.path).toBe('/api/campaigns/campaign-1');
  expect(write.body).toMatchObject({
    name: 'Original',
    location: 'Kyiv, Ukraine',
    locationId: 'kyiv-id',
    minimumFitScore: 0.4,
    systemPrompt: 'Be concise',
    linkedInConnectionId: 'sender-2',
    calendlyConnectionId: null,
    interviewUrl: 'https://calendly.com/example',
  });
});

it('saves the AI conversation settings', async () => {
  // Arrange
  const { close, requests } = setup();
  await userEvent.click(screen.getByRole('switch', { name: 'AI conversation' }));

  // Act
  await userEvent.click(screen.getByRole('button', { name: 'Save campaign' }));

  // Assert
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  const write = requests().find((request: ApiRequest) => request.method === 'PUT')!;
  expect(write.body).toMatchObject({ aiDialogueEnabled: true, aiDialogueReplyLimit: 10 });
});

it('hides the booking link when a Calendly account is used', async () => {
  // Arrange
  setup({ ...campaign, interviewUrl: '' });

  // Act
  const booking = await screen.findByText('Calendly: Calendar', { selector: 'span' });

  // Assert
  expect(booking).toBeTruthy();
  expect(screen.queryByLabelText('Interview booking link')).toBeNull();
});

it('drops the own link after switching to a Calendly account', async () => {
  // Arrange
  const { close, requests } = setup();
  await userEvent.click(screen.getByRole('combobox', { name: 'Interview booking' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Calendly: Calendar' }));

  // Act
  await userEvent.click(screen.getByRole('button', { name: 'Save campaign' }));

  // Assert
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  const write = requests().find((request: ApiRequest) => request.method === 'PUT')!;
  expect(write.body).toMatchObject({ calendlyConnectionId: 'calendar-1', interviewUrl: '' });
});

it('offers the own link when no Calendly account is connected', async () => {
  // Arrange
  setup({ ...campaign, interviewUrl: '' }, []);

  // Act
  const link = await screen.findByLabelText('Interview booking link');

  // Assert
  expect(link).toBeTruthy();
});
