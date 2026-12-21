export type PaperSize = 'A4' | 'A5' | 'Letter' | 'Legal';
export type Orientation = 'portrait' | 'landscape';

/** Ukuran kertas (lebar × tinggi, mm, portrait). */
const PAPER_MM: Record<PaperSize, readonly [number, number]> = {
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
};

export interface PageOptions {
  paper?: PaperSize;
  orientation?: Orientation;
  /** Margin kertas, dalam mm. */
  marginMm?: number;
}

export const DEFAULT_PAGE = { paper: 'A4', orientation: 'portrait', marginMm: 15 } as const;

export function pageSize(opts: PageOptions): { width: number; height: number; margin: number } {
  const [w, h] = PAPER_MM[opts.paper ?? DEFAULT_PAGE.paper];
  const landscape = (opts.orientation ?? DEFAULT_PAGE.orientation) === 'landscape';
  return {
    width: landscape ? h : w,
    height: landscape ? w : h,
    margin: opts.marginMm ?? DEFAULT_PAGE.marginMm,
  };
}

/** Aturan `@page` untuk dokumen cetak. */
export function pageCss(opts: PageOptions): string {
  const { width, height, margin } = pageSize(opts);
  return `@page { size: ${width}mm ${height}mm; margin: ${margin}mm; }`;
}
