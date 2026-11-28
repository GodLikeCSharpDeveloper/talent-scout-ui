import type { ApiReply, ApiRequest, Settings } from '../domain/types';
import { isExtension } from '../platform/settings';
import { executeRequest } from '../platform/transport';
export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}
export function createApi(settings: Settings) {
  return async <T>(
    path: string,
    method: ApiRequest['method'] = 'GET',
    body?: unknown,
  ): Promise<T> => {
    if (settings.mode === 'demo') {
      const { demoRequest } = await import('./demo');
      return structuredClone(await demoRequest({ path, method, body })) as T;
    }
    if (!isExtension())
      throw new ApiError(
        'Подключение к API доступно в установленном расширении. Загрузите папку dist в Chrome или Edge.',
      );
    let reply: ApiReply;
    try {
      reply =
        method === 'POST' &&
        /\/(sync|retry|search|screen-profile|rescreen-profile|send-introduction|analyze-reply|send-interview-invitation)$/.test(
          path,
        )
          ? await executeRequest(settings, { path, method, body })
          : ((await chrome.runtime.sendMessage({
              type: 'talentscout:request',
              request: { path, method, body },
            })) as ApiReply);
    } catch {
      throw new ApiError(
        'Связь с расширением прервана. Результат операции неизвестен — обновите данные перед повтором. При обновлении расширения перезагрузите вкладку кабинета.',
      );
    }
    if (!reply?.ok) {
      if (reply?.status === 401 && settings.sessionToken) window.dispatchEvent(new Event('talentscout:session-expired'));
      if (reply?.status === 403 && settings.sessionToken) window.dispatchEvent(new Event('talentscout:linkedin-required'));
      throw new ApiError(reply?.error ?? 'Нет ответа от расширения.', reply?.status);
    }
    return reply.data as T;
  };
}
export type Api = ReturnType<typeof createApi>;
export async function readAll<T>(api: Api, path: string): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 1000; page++) {
    const rows = await api<T[]>(
      `${path}${path.includes('?') ? '&' : '?'}page=${page}&pageSize=100`,
    );
    all.push(...rows);
    if (rows.length < 100) return all;
  }
  throw new ApiError('Слишком много записей для полного обзора. Уточните выбор кампании.');
}
