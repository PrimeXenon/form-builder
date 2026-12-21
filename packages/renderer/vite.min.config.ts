import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));

// Build berkas tunggal yang diminify penuh untuk halaman tanpa bundler: dist/min/form-builder-renderer.min.js
// Semua dependensi di-bundle. Dijalankan setelah build utama (yang mengosongkan dist).
export default defineConfig({
  resolve: {
    alias: [{ find: /^@form-builder\/([^/]+)$/, replacement: `${root}packages/$1/src/index.ts` }],
  },
  build: {
    target: 'es2022',
    outDir: 'dist/min',
    emptyOutDir: true,
    sourcemap: true,
    minify: true,
    lib: {
      entry: 'src/min.ts',
      formats: ['es'],
      fileName: () => 'form-builder-renderer.min.js',
    },
    rolldownOptions: { output: { minify: true } },
  },
});
