// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider, useApp } from '../app/context';
import { Toast } from './Toast';
import { i18n } from '../i18n';

let client: QueryClient;
beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
});
function Probe() {
  const { notify } = useApp();
  return (
    <>
      <button onClick={() => notify('Saved')}>Notify</button>
      <Toast />
    </>
  );
}
function setup() {
  client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <AppProvider initial={{ mode: 'demo', baseUrl: '', apiKey: '' }}>
        <Probe />
      </AppProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText('Notify'));
}
it('dismisses a notice after five seconds and restarts the timer for a new notice', () => {
  setup();
  act(() => vi.advanceTimersByTime(4000));
  fireEvent.click(screen.getByText('Notify'));
  act(() => vi.advanceTimersByTime(4999));
  expect(screen.getByRole('status')).toBeTruthy();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.queryByRole('status')).toBeNull();
});
it('resets the timer on hover and gives five full seconds after leaving', () => {
  setup();
  act(() => vi.advanceTimersByTime(4000));
  fireEvent.mouseEnter(screen.getByRole('status'));
  act(() => vi.advanceTimersByTime(10000));
  expect(screen.getByRole('status')).toBeTruthy();
  fireEvent.mouseLeave(screen.getByRole('status'));
  act(() => vi.advanceTimersByTime(4999));
  expect(screen.getByRole('status')).toBeTruthy();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.queryByRole('status')).toBeNull();
});
it('does not leave the next notice paused after closing a hovered notice', () => {
  setup();
  fireEvent.mouseEnter(screen.getByRole('status'));
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
  fireEvent.click(screen.getByText('Notify'));
  act(() => vi.advanceTimersByTime(5000));
  expect(screen.queryByRole('status')).toBeNull();
});
