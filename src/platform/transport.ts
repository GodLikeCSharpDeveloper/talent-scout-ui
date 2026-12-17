import type { ApiReply, ApiRequest, Settings } from '../domain/types';
import { normalizeBaseUrl } from './settings';

const allowedRoutes = [
  /^\/api\/auth\/(?:linkedin\/start|session\/exchange|me|logout)$/,
  /^\/api\/connections(?:\/(?:LinkedIn|Calendly)\/connect|\/[\w-]+\/disconnect)?$/,
  /^\/api\/campaigns(?:\/[\w-]+(?:\/(?:status|ai-settings|approval-settings|search|candidates(?:\/page)?|search-batches|events|outreach\/(?:start|exclude)|interview-invitations\/(?:approve|reject)))?)?$/,
  /^\/api\/candidates\/[\w-]+$/,
  /^\/api\/enrollments\/[\w-]+(?:\/(?:messages|review|screen-profile|rescreen-profile|send-introduction|analyze-reply|send-interview-invitation|linkedin\/(?:conversation|contact-status|connection-request|sync|retry)))?$/,
  /^\/api\/interviews$/,
  /^\/api\/integrations\/linkedin(?:\/locations)?$/,
  /^\/api\/realtime\/ticket$/,
  /^\/api\/admin\/(?:login|actions|users(?:\/[\w-]+(?:\/access)?)?|connections\/[\w-]+\/disconnect)$/,
];
export function validateRequest(request: ApiRequest) {
  if (
    !request ||
    typeof request.path !== 'string' ||
    !['GET', 'POST', 'PUT'].includes(request.method ?? 'GET')
  )
    throw new Error('Недопустимый запрос.');
  if (
    !request.path.startsWith('/api/') ||
    request.path.includes('..') ||
    request.path.includes('\\') ||
    request.path.split('?')[0].includes('%')
  )
    throw new Error('Недопустимый маршрут API.');
  const url = new URL(request.path, 'https://extension.invalid');
  if (
    url.origin !== 'https://extension.invalid' ||
    !allowedRoutes.some((r) => r.test(url.pathname)) ||
    url.hash
  )
    throw new Error('Недопустимый маршрут API.');
}
export async function executeRequest(
  settings: Settings,
  request: ApiRequest,
  timeoutMs = 120_000,
): Promise<ApiReply> {
  try {
    validateRequest(request);
    const baseUrl = normalizeBaseUrl(settings.baseUrl);
    const anonymous = /^\/api\/(?:auth\/(?:linkedin\/start|session\/exchange)|admin\/login)$/.test(request.path);
    if (!settings.sessionToken && !settings.apiKey && !anonymous)
      return {
        ok: false,
        status: 401,
        error: 'Введите API-ключ в настройках. После перезапуска браузера его нужно ввести снова.',
      };
    const response = await fetch(baseUrl + request.path, {
      method: request.method ?? 'GET',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        ...(settings.sessionToken ? { Authorization: `Bearer ${settings.sessionToken}` } : settings.apiKey ? { 'X-Api-Key': settings.apiKey } : {}),
        Accept: 'application/json',
        ...(request.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const problem = await response.json().catch(() => ({}));
      const validation =
        problem.errors && typeof problem.errors === 'object'
          ? Object.values(problem.errors)
              .flat()
              .filter((v) => typeof v === 'string')
              .join(' ')
          : '';
      const hint =
        response.status === 401
          ? 'API-ключ не принят. Проверьте настройки подключения.'
          : response.status === 409
            ? 'Состояние изменилось или действие сейчас недоступно. Обновите данные.'
            : `Запрос не выполнен (${response.status}).`;
      return { ok: false, status: response.status, error: validation || problem.detail || hint };
    }
    return { ok: true, data: response.status === 204 ? null : await response.json() };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
          ? 'Сервер не ответил вовремя. Результат операции неизвестен — обновите данные перед повтором.'
          : 'Не удалось выполнить запрос. Проверьте адрес сервера, разрешение расширения и доступность API. Если это была операция, обновите данные перед повтором.',
    };
  }
}
