// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Modal } from './ui';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  // jsdom doesn't implement PointerEvent; preserve pointer coordinates and button.
  vi.stubGlobal('PointerEvent', MouseEvent);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function dialog() {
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
describe('dialog pointer handling', () => {
  it('keeps the form open when a drag starts inside and ends outside', () => {
    const { panel, close } = dialog();
    fireEvent.pointerDown(screen.getByLabelText('Campaign name'), {
      button: 0,
      clientX: 150,
      clientY: 150,
    });
    fireEvent.pointerUp(panel, { button: 0, clientX: 20, clientY: 20 });
    fireEvent.click(panel, { clientX: 20, clientY: 20 });
    expect(close).not.toHaveBeenCalled();
  });
  it('closes on primary pointer down outside, without waiting for release', () => {
    const { panel, close } = dialog();
    fireEvent.pointerDown(panel, { button: 0, clientX: 20, clientY: 20 });
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('does not treat panel padding or right-click as backdrop dismissal', () => {
    const { panel, close } = dialog();
    fireEvent.pointerDown(panel, { button: 0, clientX: 110, clientY: 110 });
    fireEvent.pointerDown(panel, { button: 2, clientX: 20, clientY: 20 });
    expect(close).not.toHaveBeenCalled();
  });
  it('renders the dialog outside a clipped parent and closes with Escape', () => {
    const { panel, close, container } = dialog();
    expect(container.contains(panel)).toBe(false);
    fireEvent(panel, new Event('cancel', { bubbles: false, cancelable: true }));
    expect(close).toHaveBeenCalledTimes(1);
  });
});
it('an action button inside a form does not accidentally submit it', async () => {
  const submit = vi.fn((e) => e.preventDefault());
  const action = vi.fn();
  render(
    <form onSubmit={submit}>
      <Button onClick={action}>Choose</Button>
      <Button type="submit">Save</Button>
    </form>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Choose' }));
  expect(action).toHaveBeenCalledOnce();
  expect(submit).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(submit).toHaveBeenCalledOnce();
});
