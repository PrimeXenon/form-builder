import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));

// Pembungkus tipis: React dan paket @form-builder/* tidak di-bundle (dipakai dari aplikasi host).
export default defineConfig({
  resolve: {
    alias: [{ find: /^@form-builder\/([^/]+)$/, replacement: `${root}packages/$1/src/index.ts` }],
  },
  build: {
    target: 'es2022',
    lib: { entry: { index: 'src/index.ts' }, formats: ['es'] },
    sourcemap: true,
    emptyOutDir: true,
    rolldownOptions: { external: [/^react($|\/)/, /^@form-builder\//] },
  },
});
