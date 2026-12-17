// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { AdminUserPage } from './AdminUserPage';
import { anAdminUserDetail } from '../../test/admin';
import { fakeAdminServer } from '../../test/adminServer';
import { liveSettings, renderWithApp } from '../../test/render';
import type { AdminUser } from '../../domain/types';

function renderUser(patch: Partial<AdminUser> = {}, signedInAs = 'user-1') {
  const browser = fakeAdminServer({ '/api/admin/users/user-2': anAdminUserDetail(patch) });
  renderWithApp(
    <Routes>
      <Route path="/admin/users/:id" element={<AdminUserPage />} />
    </Routes>,
    {
      path: '/admin/users/user-2',
      settings: liveSettings({
        apiKey: '',
        sessionToken: 's'.repeat(43),
        user: { id: signedInAs, name: 'Owner', email: null },
      }),
    },
  );
  return browser;
}

const request = (path: string, method: string, body?: unknown) => ({
  type: 'talentscout:request',
  request: expect.objectContaining({ path, method, ...(body === undefined ? {} : { body }) }),
});

it('shows the connections, campaigns and activity of the user', async () => {
  // Act
  renderUser();

  // Assert
  expect(await screen.findByRole('heading', { name: 'Olena Recruiter' })).toBeTruthy();
  expect(screen.getByText('LinkedIn · Olena LinkedIn')).toBeTruthy();
  expect(screen.getByText('Backend team')).toBeTruthy();
  expect(screen.getByText(/41 candidates, 17 sent, 2 interviews/)).toBeTruthy();
});

it('disables the account with the reason after confirmation in the dialog', async () => {
  // Arrange
  const { api } = renderUser();
  await userEvent.click(await screen.findByRole('button', { name: 'Disable account' }));

  // Act
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Reason (optional)' }),
    'Left the company',
  );
  await userEvent.click(screen.getAllByRole('button', { name: 'Disable account' }).at(-1)!);

  // Assert
  await waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith(
      request('/api/admin/users/user-2/access', 'PUT', {
        enabled: false,
        reason: 'Left the company',
      }),
    ),
  );
});

it('enables a disabled account and shows why it was disabled', async () => {
  // Arrange
  const { api } = renderUser({
    disabledAt: '2026-12-10T10:00:00Z',
    disabledReason: 'Spam complaints',
  });

  // Act
  await userEvent.click(await screen.findByRole('button', { name: 'Enable account' }));

  // Assert
  expect(screen.getByText(/Spam complaints/)).toBeTruthy();
  await waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith(
      request('/api/admin/users/user-2/access', 'PUT', { enabled: true }),
    ),
  );
});

it('disconnects a connected account after confirmation', async () => {
  // Arrange
  const { api } = renderUser();
  vi.spyOn(window, 'confirm').mockReturnValue(true);

  // Act
  await userEvent.click(
    await screen.findByRole('button', { name: 'Disconnect LinkedIn account Olena LinkedIn' }),
  );

  // Assert
  await waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith(
      request('/api/admin/connections/connection-1/disconnect', 'POST'),
    ),
  );
});
