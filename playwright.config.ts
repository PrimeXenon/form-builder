import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

/**
 * Chromium penuh yang sudah terpasang (mis. oleh `mise run browsers`) dipakai langsung bila ada, karena
 * Playwright bawaan mencari varian "headless shell" yang bisa saja belum terunduh. Ganti dengan `CHROMIUM_PATH`.
 */
function findChromium(): string | undefined {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const dir = join(process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), '.cache', 'ms-playwright'));
  try {
    for (const name of readdirSync(dir).filter((n) => n.startsWith('chromium-')).sort().reverse()) {
      const bin = join(dir, name, 'chrome-linux64', 'chrome');
      if (existsSync(bin)) return bin;
    }
  } catch {
    /* folder belum ada */
  }
  return undefined;
}

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.spec.ts',
  outputDir: 'e2e/.results',
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1280, height: 1600 },
    launchOptions: { executablePath: findChromium() },
  },
  webServer: {
    command: 'node_modules/.bin/vite --config e2e/vite.config.ts --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
  },
});
