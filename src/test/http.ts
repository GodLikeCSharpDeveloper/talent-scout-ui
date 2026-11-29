import { vi } from 'vitest';

export const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status });

export type FetchCall = { url: string; method: string; body?: Record<string, unknown> };

export function stubFetch(
  respond: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  const calls: FetchCall[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({
      url,
      method: init?.method ?? 'GET',
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    return respond(url, init);
  });
  vi.stubGlobal('fetch', fetcher);
  return { fetcher, calls };
}

export const stubJsonFetch = (data: unknown) => stubFetch(() => jsonResponse(data));
