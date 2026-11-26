import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { HubConnectionBuilder, HttpTransportType, LogLevel } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { useApp } from '../app/context';
import { executeRequest } from '../platform/transport';
import { t } from '../i18n';
import { searchCompletedMessage, type WorkspaceNotification } from './notifications';
import { ConnectionBadge } from './ConnectionBadge';

export interface OperationProgress {
  campaignId: string;
  enrollmentId: string | null;
  operation: 'Search' | 'Screening';
  state: 'Running' | 'Completed' | 'Failed';
  added?: number;
  scanned?: number;
}
type Status = 'demo' | 'connecting' | 'connected' | 'reconnecting' | 'offline' | 'key-required';
const Context = createContext<{ status: Status; operations: OperationProgress[] }>({
  status: 'demo',
  operations: [],
});
export const useRealtime = () => useContext(Context);
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { settings, notify } = useApp();
  const client = useQueryClient();
  const [status, setStatus] = useState<Status>('demo');
  const [operations, setOperations] = useState<OperationProgress[]>([]);
  useEffect(() => {
    setOperations([]);
    if (settings.mode === 'demo') {
      setStatus('demo');
      return;
    }
    if (!settings.apiKey) {
      setStatus('key-required');
      return;
    }
    let disposed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let invalidate: ReturnType<typeof setTimeout> | undefined;
    let online = false;
    const refresh = () => {
      if (invalidate || disposed) return;
      invalidate = setTimeout(() => {
        invalidate = undefined;
        if (!disposed)
          void (async () => {
            // Discard an in-flight page snapshot before requesting its new sorted contents.
            // Invalidating alone can reuse the initial pending request and miss a push update.
            await client.cancelQueries({ queryKey: ['candidate-page'] }, { silent: true });
            if (!disposed)
              await client.invalidateQueries({
                predicate: (query) => query.queryKey[0] !== 'locations',
              });
          })();
      }, 150);
    };
    const connection = new HubConnectionBuilder()
      .withUrl(`${settings.baseUrl}/hubs/workspace`, {
        skipNegotiation: true,
        transport: HttpTransportType.WebSockets,
        accessTokenFactory: async () => {
          const reply = await executeRequest(
            settings,
            { path: '/api/realtime/ticket', method: 'POST' },
            10_000,
          );
          if (!reply.ok) throw new Error(reply.error);
          const ticket = (reply.data as { ticket?: string })?.ticket;
          if (!ticket) throw new Error('Invalid realtime ticket');
          return ticket;
        },
      })
      .configureLogging(LogLevel.None)
      .withAutomaticReconnect([0, 1000, 3000, 10000])
      .build();
    connection.on('WorkspaceChanged', refresh);
    const seen = new Set<string>();
    connection.on('WorkspaceNotification', (notification: WorkspaceNotification) => {
      if (disposed || notification.type !== 'SearchCompleted' || seen.has(notification.id)) return;
      seen.add(notification.id);
      if (seen.size > 100) seen.delete(seen.values().next().value!);
      notify(
        searchCompletedMessage(
          notification.count,
          notification.automaticApproval,
          notification.campaignName,
        ),
      );
      refresh();
    });
    connection.on('OperationProgress', (progress: OperationProgress) => {
      if (disposed) return;
      setOperations((current) => [
        ...current.filter(
          (item) =>
            !(
              item.operation === progress.operation &&
              item.campaignId === progress.campaignId &&
              item.enrollmentId === progress.enrollmentId
            ),
        ),
        ...(progress.state === 'Running' ? [progress] : []),
      ]);
      if (progress.state === 'Failed')
        notify('Operation failed. Check the campaign activity and retry if appropriate.', 'error');
      refresh();
    });
    connection.onreconnecting(() => {
      online = false;
      if (!disposed) {
        setStatus('reconnecting');
        setOperations([]);
      }
    });
    connection.onreconnected(() => {
      online = true;
      if (!disposed) {
        setStatus('connected');
        refresh();
      }
    });
    const start = async () => {
      if (disposed) return;
      setStatus('connecting');
      try {
        await connection.start();
        if (!disposed) {
          online = true;
          setStatus('connected');
          refresh();
        }
      } catch {
        online = false;
        if (!disposed) {
          setStatus('offline');
          retry = setTimeout(start, 5000);
        }
      }
    };
    connection.onclose(() => {
      online = false;
      if (!disposed) {
        setStatus('offline');
        setOperations([]);
        retry = setTimeout(start, 5000);
      }
    });
    // Snapshot reconciliation is retained when push is unavailable.
    const fallback = setInterval(() => {
      if (!online) refresh();
    }, 30_000);
    void start();
    return () => {
      disposed = true;
      clearInterval(fallback);
      clearTimeout(retry);
      clearTimeout(invalidate);
      void connection.stop().catch(() => {});
    };
  }, [settings.mode, settings.baseUrl, settings.apiKey, client, notify]);
  return <Context.Provider value={{ status, operations }}>{children}</Context.Provider>;
}
export function LiveStatus() {
  const { status, operations } = useRealtime();
  const labels: Record<Status, string> = {
    demo: 'Demo mode',
    connecting: 'Connecting…',
    connected: 'Live',
    reconnecting: 'Reconnecting…',
    offline: 'Server disconnected',
    'key-required': 'API key required',
  };
  return (
    <div className="realtime-status" aria-live="polite">
      <ConnectionBadge state={status} label={t(labels[status])} />
      {operations.length > 0 && (
        <span className="operation-count">
          {t('Running operations')}: {operations.length}
        </span>
      )}
    </div>
  );
}
