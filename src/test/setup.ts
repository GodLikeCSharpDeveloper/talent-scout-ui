import { afterEach, beforeEach, vi } from 'vitest';
import { i18n } from '../i18n';
import { clearTestClients } from './queryClient';
import { installDomPolyfills } from './dom';

installDomPolyfills();

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

afterEach(async () => {
  if (typeof document !== 'undefined') {
    const { cleanup } = await import('@testing-library/react');
    cleanup();
  }
  clearTestClients();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
