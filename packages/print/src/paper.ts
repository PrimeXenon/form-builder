import { pageSize, type Orientation, type PageSettings, type PaperSize } from '@form-builder/core';

// Daftar kertas dan ukurannya ada di core (disimpan di skema, dipakai builder/renderer/print).
export { pageSize, type Orientation, type PaperSize };

/** Opsi kertas saat mencetak; nilai yang diisi menimpa `page` pada skema. */
export type PageOptions = Partial<PageSettings>;

/** Aturan `@page` untuk dokumen cetak. */
export function pageCss(opts: PageOptions): string {
  const { width, height, margin } = pageSize(opts);
  return `@page { size: ${width}mm ${height}mm; margin: ${margin}mm; }`;
}
