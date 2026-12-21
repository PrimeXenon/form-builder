/** Kertas yang tersedia. Ukuran dalam mm, orientasi portrait (lebar × tinggi). */
export const PAPER_SIZES = [
  { id: 'A3', widthMm: 297, heightMm: 420 },
  { id: 'A4', widthMm: 210, heightMm: 297 },
  { id: 'A5', widthMm: 148, heightMm: 210 },
  { id: 'A6', widthMm: 105, heightMm: 148 },
  { id: 'B4', widthMm: 250, heightMm: 353 },
  { id: 'B5', widthMm: 176, heightMm: 250 },
  // F4 (Folio) lazim dipakai di Indonesia dan tidak ada di standar ISO.
  { id: 'F4', widthMm: 215, heightMm: 330 },
  { id: 'Letter', widthMm: 215.9, heightMm: 279.4 },
  { id: 'Legal', widthMm: 215.9, heightMm: 355.6 },
] as const;

export type PaperSize = (typeof PAPER_SIZES)[number]['id'];
export type Orientation = 'portrait' | 'landscape';

export const MAX_MARGIN_MM = 50;

export interface PageSettings {
  /**
   * Id kertas dari `PAPER_SIZES`. Id yang tidak dikenal (mis. kertas dari versi library yang lebih baru) tidak
   * menolak skema; tampilan dan cetak memakai A4 (lihat `findPaper`).
   */
  paper: PaperSize | (string & {});
  orientation?: Orientation;
  /** Margin kertas, dalam mm. */
  marginMm?: number;
}

/** Kertas bila skema tidak menyebutkannya; sama dengan bawaan cetak. */
export const DEFAULT_PAGE = { paper: 'A4', orientation: 'portrait', marginMm: 15 } as const;

export interface PageSize {
  width: number;
  height: number;
  margin: number;
}

/** Kertas dengan id `id`; bila kosong atau tidak ada di daftar, jatuh ke A4. */
export function findPaper(id?: string): (typeof PAPER_SIZES)[number] {
  return PAPER_SIZES.find((p) => p.id === id) ?? PAPER_SIZES.find((p) => p.id === DEFAULT_PAGE.paper)!;
}

/** Ukuran halaman dalam mm setelah orientasi diterapkan; nilai yang tidak diisi memakai bawaan. */
export function pageSize(page: Partial<PageSettings> = {}): PageSize {
  const paper = findPaper(page.paper);
  const landscape = (page.orientation ?? DEFAULT_PAGE.orientation) === 'landscape';
  return {
    width: landscape ? paper.heightMm : paper.widthMm,
    height: landscape ? paper.widthMm : paper.heightMm,
    margin: page.marginMm ?? DEFAULT_PAGE.marginMm,
  };
}
