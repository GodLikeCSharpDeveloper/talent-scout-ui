// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppearanceSettings } from './Appearance';
import { fakeChrome } from '../../test/chrome';
import { i18n } from '../../i18n';

it('applies and persists the chosen interface language', async () => {
  // Arrange
  const { local } = fakeChrome();
  render(<AppearanceSettings />);

  // Act
  await userEvent.click(screen.getByRole('combobox', { name: 'Interface language' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Українська' }));

  // Assert
  await expect.poll(() => local.preferences).toMatchObject({ language: 'uk' });
  expect(i18n.language).toBe('uk');
});
