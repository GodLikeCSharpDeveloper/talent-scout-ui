import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  ...{ test: { setupFiles: ['src/test/setup.ts'] } },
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
