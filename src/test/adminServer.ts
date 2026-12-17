import { fakeChrome } from './chrome';

export function fakeAdminServer(responses: Record<string, unknown>) {
  const browser = fakeChrome();
  browser.api.runtime.sendMessage.mockImplementation(
    async ({ request }: { request: { path: string } }) => ({
      ok: true,
      data: responses[request.path] ?? null,
    }),
  );
  return browser;
}
