// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { useApp } from '../app/context';
import { RealtimeProvider, useRealtime } from './Realtime';
import { stubJsonFetch } from '../test/http';
import { createTestClient } from '../test/queryClient';
import { liveSettings, renderWithApp } from '../test/render';
import { hub } from '../test/signalr';

vi.mock('@microsoft/signalr', () => import('../test/signalr'));

function Probe() {
  const { status, operations } = useRealtime();
  return (
    <div>
      {status} · {operations.length}
    </div>
  );
}

function NoticeProbe() {
  const { notice } = useApp();
  return <span>{notice?.text}</span>;
}

async function connect(apiKey = 'secret-key') {
  const client = createTestClient();
  const view = renderWithApp(
    <RealtimeProvider>
      <Probe />
      <NoticeProbe />
    </RealtimeProvider>,
    { client, settings: liveSettings({ apiKey }), router: false },
  );
  await screen.findByText('connected · 0');
  return view;
}

const searchCompleted = {
  id: 'batch-1',
  type: 'SearchCompleted',
  campaignId: 'c1',
  campaignName: 'Backend team',
  count: 50,
  automaticApproval: false,
};

beforeEach(() => {
  hub.reset();
});

describe('RealtimeProvider', () => {
  it('connects to the workspace hub of the configured server', async () => {
    // Act
    await connect();

    // Assert
    expect(hub.url.mock.calls[0][0]).toBe('http://localhost:5262/hubs/workspace');
  });

  it('tracks AI progress pushed by the server', async () => {
    // Arrange
    await connect();

    // Act
    act(() =>
      hub.emit('OperationProgress', {
        campaignId: 'c1',
        enrollmentId: 'e1',
        operation: 'Screening',
        state: 'Running',
      }),
    );

    // Assert
    expect(screen.getByText('connected · 1')).toBeTruthy();
  });

  it('refreshes queries when the workspace changes', async () => {
    // Arrange
    const { client } = await connect();
    const refresh = vi.spyOn(client, 'invalidateQueries');

    // Act
    act(() => hub.emit('WorkspaceChanged', { entities: ['Enrollment'] }));

    // Assert
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('reports reconnecting and clears running operations', async () => {
    // Arrange
    await connect();
    act(() =>
      hub.emit('OperationProgress', {
        campaignId: 'c1',
        enrollmentId: 'e1',
        operation: 'Screening',
        state: 'Running',
      }),
    );

    // Act
    act(() => hub.emit('reconnecting'));

    // Assert
    expect(screen.getByText('reconnecting · 0')).toBeTruthy();
  });

  it('reports the connection again after reconnecting', async () => {
    // Arrange
    await connect();
    act(() => hub.emit('reconnecting'));

    // Act
    act(() => hub.emit('reconnected'));

    // Assert
    expect(screen.getByText('connected · 0')).toBeTruthy();
  });

  it('stops the connection cleanly on unmount', async () => {
    // Arrange
    const { unmount } = await connect();

    // Act
    unmount();

    // Assert
    expect(hub.stop).toHaveBeenCalledOnce();
  });

  it('uses a short ticket for the WebSocket instead of placing the API key in its URL', async () => {
    // Arrange
    const { fetcher } = stubJsonFetch({ ticket: 'short-lived-ticket' });
    await connect('long-lived-secret');
    const factory = hub.url.mock.calls[0][1].accessTokenFactory;

    // Act
    const ticket = await factory();

    // Assert
    expect(ticket).toBe('short-lived-ticket');
    expect(fetcher).toHaveBeenCalledWith(
      'http://localhost:5262/api/realtime/ticket',
      expect.objectContaining({
        headers: expect.objectContaining({ 'X-Api-Key': 'long-lived-secret' }),
      }),
    );
  });

  it('announces a server search notification with the manual approval mode', async () => {
    // Arrange
    await connect('key');

    // Act
    act(() => hub.emit('WorkspaceNotification', searchCompleted));

    // Assert
    expect(
      screen.getByText('Backend team: found 50 candidates. Review and approve suitable profiles.'),
    ).toBeTruthy();
  });

  it('ignores a duplicate notification event', async () => {
    // Arrange
    await connect('key');
    act(() => hub.emit('WorkspaceNotification', searchCompleted));

    // Act
    act(() => hub.emit('WorkspaceNotification', { ...searchCompleted, automaticApproval: true }));

    // Assert
    expect(screen.queryByText(/approved automatically/)).toBeNull();
  });

  it('announces a new search notification with the automatic approval mode', async () => {
    // Arrange
    await connect('key');
    act(() => hub.emit('WorkspaceNotification', searchCompleted));

    // Act
    act(() =>
      hub.emit('WorkspaceNotification', {
        ...searchCompleted,
        id: 'batch-2',
        automaticApproval: true,
      }),
    );

    // Assert
    expect(
      screen.getByText(
        'Backend team: found 50 candidates. Suitable profiles will be approved automatically.',
      ),
    ).toBeTruthy();
  });
});
