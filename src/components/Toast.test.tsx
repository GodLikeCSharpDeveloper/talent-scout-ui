// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { useApp } from '../app/context';
import { Toast } from './Toast';
import { demoSettings, renderWithApp } from '../test/render';

function Probe() {
  const { notify } = useApp();
  return (
    <>
      <button onClick={() => notify('Saved')}>Notify</button>
      <Toast />
    </>
  );
}

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const notify = () => fireEvent.click(screen.getByText('Notify'));
const notice = () => screen.queryByRole('status');

function showNotice() {
  renderWithApp(<Probe />, { settings: demoSettings({ baseUrl: '' }), router: false });
  notify();
}

function leaveAfterLongHover() {
  showNotice();
  advance(4000);
  fireEvent.mouseEnter(screen.getByRole('status'));
  advance(10000);
  fireEvent.mouseLeave(screen.getByRole('status'));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Toast', () => {
  it('dismisses a notice after five seconds', () => {
    // Arrange
    showNotice();

    // Act
    advance(5000);

    // Assert
    expect(notice()).toBeNull();
  });

  it('restarts the timer for a new notice', () => {
    // Arrange
    showNotice();
    advance(4000);

    // Act
    notify();
    advance(4999);

    // Assert
    expect(notice()).toBeTruthy();
  });

  it('dismisses a new notice five seconds after it appeared', () => {
    // Arrange
    showNotice();
    advance(4000);
    notify();

    // Act
    advance(5000);

    // Assert
    expect(notice()).toBeNull();
  });

  it('keeps a hovered notice open', () => {
    // Arrange
    showNotice();
    advance(4000);

    // Act
    fireEvent.mouseEnter(screen.getByRole('status'));
    advance(10000);

    // Assert
    expect(notice()).toBeTruthy();
  });

  it('resets the timer on hover and gives five full seconds after leaving', () => {
    // Arrange
    leaveAfterLongHover();

    // Act
    advance(4999);

    // Assert
    expect(notice()).toBeTruthy();
  });

  it('dismisses a notice five seconds after the pointer leaves', () => {
    // Arrange
    leaveAfterLongHover();

    // Act
    advance(5000);

    // Assert
    expect(notice()).toBeNull();
  });

  it('does not leave the next notice paused after closing a hovered notice', () => {
    // Arrange
    showNotice();
    fireEvent.mouseEnter(screen.getByRole('status'));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));

    // Act
    notify();
    advance(5000);

    // Assert
    expect(notice()).toBeNull();
  });
});
