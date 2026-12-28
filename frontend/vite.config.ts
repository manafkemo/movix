import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const host = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env?.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: 'ws',
          host,
          port: 5174,
        }
      : undefined,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
    proxy: {
      '/api/v1': {
        target: 'https://movix-api.manafkemo.workers.dev',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
});
