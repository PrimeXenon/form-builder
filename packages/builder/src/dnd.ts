import { DRAG_TYPE } from './target.js';

/** Hanya terima seretan field builder, bukan berkas atau teks dari luar. */
export const accepts = (e: DragEvent): boolean => !e.dataTransfer || [...e.dataTransfer.types].includes(DRAG_TYPE);

/** Hapus semua penanda drop (`data-drop`) di dalam shadow root yang sama dengan `from`. */
export function clearHints(from: Element): void {
  (from.getRootNode() as ParentNode).querySelectorAll('[data-drop]').forEach((n) => n.removeAttribute('data-drop'));
}
