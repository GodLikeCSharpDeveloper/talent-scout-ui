import { vi } from 'vitest';

type Handler = (...args: unknown[]) => void;

export const hub = {
  handlers: new Map<string, Handler>(),
  start: vi.fn(async () => {}),
  stop: vi.fn(async () => {}),
  url: vi.fn(),
  emit(name: string, ...args: unknown[]) {
    hub.handlers.get(name)!(...args);
  },
  reset() {
    hub.handlers.clear();
    hub.start.mockClear();
    hub.stop.mockClear();
    hub.url.mockClear();
  },
};

export const HttpTransportType = { WebSockets: 1 };
export const LogLevel = { None: 6 };

export class HubConnectionBuilder {
  withUrl(...args: unknown[]) {
    hub.url(...args);
    return this;
  }
  configureLogging() {
    return this;
  }
  withAutomaticReconnect() {
    return this;
  }
  build() {
    return {
      start: hub.start,
      stop: hub.stop,
      on: (name: string, callback: Handler) => hub.handlers.set(name, callback),
      onreconnecting: (callback: Handler) => hub.handlers.set('reconnecting', callback),
      onreconnected: (callback: Handler) => hub.handlers.set('reconnected', callback),
      onclose: (callback: Handler) => hub.handlers.set('close', callback),
    };
  }
}
