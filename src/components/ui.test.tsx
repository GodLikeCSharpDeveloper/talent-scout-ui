// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Modal } from './ui';

function renderDialog() {
  const close = vi.fn();
  const { container } = render(
    <Modal title="Create campaign" onClose={close}>
      <input aria-label="Campaign name" />
      <Button>Inner action</Button>
    </Modal>,
  );
  const panel = screen.getByRole('dialog');
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    right: 600,
    top: 100,
    bottom: 600,
    width: 500,
    height: 500,
    x: 100,
    y: 100,
    toJSON() {},
  });
  return { panel, close, container };
}

function renderForm() {
  const submit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
  const action = vi.fn();
  render(
    <form onSubmit={submit}>
      <Button onClick={action}>Choose</Button>
      <Button type="submit">Save</Button>
    </form>,
  );
  return { submit, action };
}

describe('Modal pointer handling', () => {
  beforeEach(() => {
    vi.stubGlobal('PointerEvent', MouseEvent);
  });

  it('keeps the form open when a drag starts inside and ends outside', () => {
    // Arrange
    const { panel, close } = renderDialog();

    // Act
    fireEvent.pointerDown(screen.getByLabelText('Campaign name'), {
      button: 0,
      clientX: 150,
      clientY: 150,
    });
    fireEvent.pointerUp(panel, { button: 0, clientX: 20, clientY: 20 });
    fireEvent.click(panel, { clientX: 20, clientY: 20 });

    // Assert
    expect(close).not.toHaveBeenCalled();
  });

  it('closes on primary pointer down outside, without waiting for release', () => {
    // Arrange
    const { panel, close } = renderDialog();

    // Act
    fireEvent.pointerDown(panel, { button: 0, clientX: 20, clientY: 20 });

    // Assert
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('does not treat panel padding or right-click as backdrop dismissal', () => {
    // Arrange
    const { panel, close } = renderDialog();

    // Act
    fireEvent.pointerDown(panel, { button: 0, clientX: 110, clientY: 110 });
    fireEvent.pointerDown(panel, { button: 2, clientX: 20, clientY: 20 });

    // Assert
    expect(close).not.toHaveBeenCalled();
  });

  it('renders the dialog outside a clipped parent', () => {
    // Act
    const { panel, container } = renderDialog();

    // Assert
    expect(container.contains(panel)).toBe(false);
  });

  it('closes with Escape', () => {
    // Arrange
    const { panel, close } = renderDialog();

    // Act
    fireEvent(panel, new Event('cancel', { bubbles: false, cancelable: true }));

    // Assert
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe('Button', () => {
  it('does not submit the form from an action button', async () => {
    // Arrange
    const { submit, action } = renderForm();

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Choose' }));

    // Assert
    expect(action).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
  });

  it('submits the form from a submit button', async () => {
    // Arrange
    const { submit } = renderForm();

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Assert
    expect(submit).toHaveBeenCalledOnce();
  });

  it('disables itself and reports progress while loading', () => {
    // Act
    render(<Button loading>Save</Button>);

    // Assert
    const button = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
  });
});
