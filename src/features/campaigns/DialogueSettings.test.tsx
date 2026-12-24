// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DialogueSettings } from './DialogueSettings';
import { renderWithApp } from '../../test/render';

function setup(enabled: boolean) {
  const onEnabledChange = vi.fn();
  const onReplyLimitChange = vi.fn();
  renderWithApp(
    <DialogueSettings
      enabled={enabled}
      onEnabledChange={onEnabledChange}
      replyLimit={10}
      onReplyLimitChange={onReplyLimitChange}
    />,
  );
  return { onEnabledChange, onReplyLimitChange };
}

it('hides the reply limit while the conversation is off', async () => {
  // Arrange
  const { onEnabledChange } = setup(false);

  // Act
  await userEvent.click(screen.getByRole('switch', { name: 'AI conversation' }));

  // Assert
  expect(screen.queryByRole('spinbutton')).toBeNull();
  expect(onEnabledChange).toHaveBeenCalledWith(true);
});

it('changes the reply limit while the conversation is on', () => {
  // Arrange
  const { onReplyLimitChange } = setup(true);

  // Act
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '5' } });

  // Assert
  expect(onReplyLimitChange).toHaveBeenCalledWith(5);
});
