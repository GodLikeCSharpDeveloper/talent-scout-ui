import type { ApiReply, ApiRequest } from '../domain/types';
import { readSettings } from './settings';
import { executeRequest } from './transport';

void chrome.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });

chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL('index.html');
  const tabs = await chrome.tabs.query({});
  const existing = tabs.find((tab) => tab.url?.startsWith(url));
  if (existing?.id) {
    await chrome.tabs.update(existing.id, { active: true });
    if (existing.windowId) await chrome.windows.update(existing.windowId, { focused: true });
  } else await chrome.tabs.create({ url });
});

chrome.runtime.onMessage.addListener(
  (
    message: { type?: string; request?: ApiRequest },
    sender,
    sendResponse: (response: ApiReply) => void,
  ) => {
    if (
      sender.id !== chrome.runtime.id ||
      !sender.url?.startsWith(chrome.runtime.getURL('index.html')) ||
      message?.type !== 'talentscout:request' ||
      !message.request
    )
      return false;
    void readSettings()
      .then((settings) =>
        settings.mode === 'live'
          ? executeRequest(settings, message.request!)
          : {
              ok: false as const,
              error: 'Режим подключения изменился. Обновите вкладку кабинета.',
            },
      )
      .then(sendResponse)
      .catch(() =>
        sendResponse({ ok: false, error: 'Не удалось прочитать настройки подключения.' }),
      );
    return true;
  },
);
