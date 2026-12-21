/** Skala tampilan: 1 = 100% (ukuran kertas sebenarnya, 96 dpi), atau `'fit'` = pas lebar area (tidak diperbesar). */
export type Zoom = number | 'fit';

export const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;
export const MIN_ZOOM = ZOOM_STEPS[0];
export const MAX_ZOOM = ZOOM_STEPS[ZOOM_STEPS.length - 1]!;

const EPS = 0.001;

/** Langkah zoom berikutnya dari skala efektif saat ini; tetap di batas bila sudah di ujung. */
export function stepZoom(scale: number, direction: 1 | -1): number {
  if (direction === 1) return ZOOM_STEPS.find((s) => s > scale + EPS) ?? MAX_ZOOM;
  return [...ZOOM_STEPS].reverse().find((s) => s < scale - EPS) ?? MIN_ZOOM;
}

/** Terima `"fit"`, atau bilangan positif (1 = 100%); selain itu `undefined`. Hasil angka dibatasi ke rentang zoom. */
export function parseZoom(value: unknown): Zoom | undefined {
  if (value === 'fit') return 'fit';
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, n));
}

/** Skala "pas lebar": mengecil bila area lebih sempit dari kertas, tidak pernah membesar. */
export function fitScale(availablePx: number, sheetPx: number): number {
  if (availablePx <= 0 || sheetPx <= 0) return 1;
  return Math.max(0.1, Math.min(1, availablePx / sheetPx));
}

/** 1 mm CSS = 96 / 25,4 px. */
export const MM_TO_PX = 96 / 25.4;
