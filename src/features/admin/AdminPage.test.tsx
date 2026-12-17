// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminPage } from './AdminPage';
import { anAdminUser } from '../../test/admin';
import { fakeAdminServer } from '../../test/adminServer';
import { liveSettings, renderWithApp } from '../../test/render';

const users = [
  anAdminUser(),
  anAdminUser({
    id: 'user-3',
    name: 'Taras Sourcer',
    email: 'taras@example.com',
    disabledAt: '2026-12-10T10:00:00Z',
    linkedInStatus: 'NeedsReconnect',
  }),
];

function renderPage(responses: Record<string, unknown> = { '/api/admin/users': users }) {
  fakeAdminServer(responses);
  renderWithApp(<AdminPage />, {
    settings: liveSettings({ apiKey: '', sessionToken: 's'.repeat(43) }),
  });
}

it('lists users with their access, LinkedIn status and activity', async () => {
  // Act
  renderPage();

  // Assert
  const row = (await screen.findByRole('link', { name: 'Open user: Olena Recruiter' })).closest(
    'tr',
  )!;
  expect(within(row).getByText('Enabled')).toBeTruthy();
  expect(within(row).getByText('Account active')).toBeTruthy();
  expect(within(row).getByText('2 / 3')).toBeTruthy();
  expect(within(row).getByText('17')).toBeTruthy();
  const disabled = screen.getByRole('link', { name: 'Open user: Taras Sourcer' }).closest('tr')!;
  expect(within(disabled).getByText('Disabled')).toBeTruthy();
  expect(within(disabled).getByText('Reconnect required')).toBeTruthy();
});

it('finds users by email', async () => {
  // Arrange
  renderPage();
  await screen.findByRole('link', { name: 'Open user: Olena Recruiter' });

  // Act
  await userEvent.type(screen.getByRole('textbox', { name: 'Search users' }), 'taras@');

  // Assert
  expect(screen.queryByRole('link', { name: 'Open user: Olena Recruiter' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Open user: Taras Sourcer' })).toBeTruthy();
});

it('shows only disabled users with the disabled filter', async () => {
  // Arrange
  renderPage();
  await screen.findByRole('link', { name: 'Open user: Olena Recruiter' });

  // Act
  await userEvent.click(screen.getByRole('button', { name: 'Disabled users' }));

  // Assert
  expect(screen.queryByRole('link', { name: 'Open user: Olena Recruiter' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Open user: Taras Sourcer' })).toBeTruthy();
});

it('shows who changed whose access in the action log', async () => {
  // Arrange
  renderPage({
    '/api/admin/users': users,
    '/api/admin/actions?pageSize=100': [
      {
        id: 'action-1',
        actorId: 'user-1',
        actorName: 'Owner',
        targetUserId: 'user-3',
        targetName: 'Taras Sourcer',
        action: 'UserDisabled',
        details: 'Left the company',
        occurredAt: '2026-12-10T10:00:00Z',
      },
    ],
  });

  // Act
  await userEvent.click(screen.getByRole('button', { name: 'Action log' }));

  // Assert
  expect(await screen.findByText('Account disabled')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Taras Sourcer' })).toBeTruthy();
  expect(screen.getByText(/by Owner · Left the company/)).toBeTruthy();
});
