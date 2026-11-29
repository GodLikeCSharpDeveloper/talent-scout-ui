import { QueryClient, type DefaultOptions } from '@tanstack/react-query';

const clients = new Set<QueryClient>();

export function createTestClient(queries: DefaultOptions['queries'] = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, ...queries }, mutations: { retry: false } },
  });
  clients.add(client);
  return client;
}

export function clearTestClients() {
  clients.forEach((client) => client.clear());
  clients.clear();
}
