import { defineConfig } from '@playwright/test';

/**
 * Browser dari `mise run browsers`. Untuk memakai Chromium lain (mis. yang sudah terpasang di sistem),
 * isi `CHROMIUM_PATH` dengan path binary-nya.
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.spec.ts',
  outputDir: 'e2e/.results',
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1280, height: 1600 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: [
    {
      command: 'node_modules/.bin/vite --config e2e/vite.config.ts --host 127.0.0.1',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: true,
    },
    {
      // Melayani berkas hasil build apa adanya (tes berkas .min.js); jalankan `pnpm build` dulu.
      command: 'node e2e/static-server.mjs',
      url: 'http://127.0.0.1:4174/e2e/static-server.mjs',
      reuseExistingServer: true,
    },
  ],
});
