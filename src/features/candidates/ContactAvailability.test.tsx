// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { ContactAvailability } from './ContactAvailability';
import { fakeChrome } from '../../test/chrome';
import { renderWithApp } from '../../test/render';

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
  // Arrange
  const { api } = fakeChrome();
  api.runtime.sendMessage.mockResolvedValue({ ok: true, data: state });

  // Act
  renderWithApp(
    <>
      <ContactAvailability id="e1" />
      <ContactAvailability id="e1" />
    </>,
    { router: false },
  );

  // Assert
  expect(await screen.findAllByRole('img', { name: new RegExp(text) })).toHaveLength(2);
  expect(screen.queryByText(new RegExp(text))).toBeNull();
  expect(api.runtime.sendMessage).toHaveBeenCalledTimes(1);
  expect(api.runtime.sendMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      request: expect.objectContaining({
        path: '/api/enrollments/e1/linkedin/contact-status',
        method: 'GET',
      }),
    }),
  );
});
