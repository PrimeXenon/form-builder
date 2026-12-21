import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL('./harness', import.meta.url)),
  resolve: {
    alias: [{ find: /^@form-builder\/([^/]+)$/, replacement: `${root}packages/$1/src/index.ts` }],
  },
  // Port demo. Tes Playwright menjalankan server sendiri di port lain (lihat playwright.config.ts).
  server: { port: 4173, strictPort: true },
});
