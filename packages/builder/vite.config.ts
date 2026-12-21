import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));

// Semua dependensi (preact, core, ui-shared) di-bundle ke dalam hasil build,
// supaya tidak bentrok dengan versi di aplikasi host.
export default defineConfig({
  resolve: {
    alias: [{ find: /^@form-builder\/([^/]+)$/, replacement: `${root}packages/$1/src/index.ts` }],
  },
  build: {
    target: 'es2022',
    lib: {
      entry: { index: 'src/index.ts', register: 'src/register.ts' },
      formats: ['es'],
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
