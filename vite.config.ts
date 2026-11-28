import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  ...{ test: { environmentMatchGlobs: [
    ['src/components/Toast.test.tsx', 'jsdom'],
    ['src/components/ui.test.tsx', 'jsdom'],
    ['src/features/campaigns/CampaignForm.test.tsx', 'jsdom'],
    ['src/features/candidates/CandidateDetail.test.tsx', 'jsdom'],
    ['src/features/candidates/CandidateSyncControls.test.tsx', 'jsdom'],
    ['src/features/candidates/CandidateTable.live.test.tsx', 'jsdom'],
    ['src/features/candidates/CandidateTable.test.tsx', 'jsdom'],
    ['src/features/candidates/ContactAvailability.test.tsx', 'jsdom'],
    ['src/features/candidates/FailedAttempt.test.tsx', 'jsdom'],
    ['src/features/settings/AccountRestrictionBanner.test.tsx', 'jsdom'],
    ['src/features/settings/ConnectLinkedInGate.test.tsx', 'jsdom'],
    ['src/features/settings/Connections.test.tsx', 'jsdom'],
    ['src/features/settings/Settings.test.tsx', 'jsdom'],
    ['src/preferences/store.test.ts', 'jsdom'],
    ['src/realtime/Realtime.test.tsx', 'jsdom'],
  ] } },
  plugins: [react()],
  base: './',
  build: {
    target: 'chrome120',
    rollupOptions: {
      input: {
        app: resolve(import.meta.dirname, 'index.html'),
        background: resolve(import.meta.dirname, 'src/platform/background.ts'),
      },
      output: {
        manualChunks: { signalr: ['@microsoft/signalr'], tooltips: ['@radix-ui/react-tooltip'] },
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
      },
    },
  },
});
