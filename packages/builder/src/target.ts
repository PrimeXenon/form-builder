import {
  canMoveField,
  findField,
  isSection,
  locateField,
  type FieldAddress,
  type FieldType,
  type FormDefinition,
  type Target,
} from '@form-builder/core';

/**
 * Tentukan di mana field baru ditaruh berdasarkan seleksi:
 * - tidak ada seleksi → akhir form
 * - section terpilih → di dalam section itu (paling akhir)
 * - kolom tabel terpilih → kolom baru setelahnya (section/tabel: setelah tabelnya)
 * - field lain → tepat setelahnya
 */
export function insertTarget(form: FormDefinition, selected: FieldAddress | null, type: FieldType): Target {
  if (!selected || !findField(form, selected)) return {};
  const loc = locateField(form, selected);
  const leaf = type !== 'section' && type !== 'repeater';
  if (loc.kind === 'repeater') {
    if (leaf) return { parent: loc.parent, index: loc.index + 1 };
    const table = locateField(form, loc.parent!);
    return { parent: table.parent, index: table.index + 1 };
  }
  if (isSection(loc.field)) return { parent: loc.field.id };
  return { parent: loc.parent, index: loc.index + 1 };
}

export const sameAddress = (a: FieldAddress | null, b: FieldAddress | null): boolean => {
  if (a === null || b === null) return a === b;
  if (typeof a === 'string' || typeof b === 'string') return a === b;
  return a.id === b.id && a.parent === b.parent;
};

export const addressKey = (a: FieldAddress): string => (typeof a === 'string' ? a : `${a.parent}/${a.id}`);

// ---------------------------------------------------------------------------
// Drag-drop
// ---------------------------------------------------------------------------

export type Zone = 'before' | 'after' | 'into';
export type DragPayload = { kind: 'new'; type: FieldType } | { kind: 'move'; address: FieldAddress };

/** Tipe MIME penanda bahwa yang diseret adalah field builder (bukan teks atau berkas dari luar). */
export const DRAG_TYPE = 'application/x-fb-field';

/**
 * Zona drop berdasarkan posisi pointer di dalam kotak field.
 * Section punya zona tengah ("masuk ke dalam"); field lain dibagi dua: atas/bawah.
 */
export function zoneFor(offsetY: number, height: number, isContainer: boolean): Zone {
  if (height <= 0) return 'after';
  const ratio = offsetY / height;
  if (isContainer) return ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'into';
  return ratio < 0.5 ? 'before' : 'after';
}

/** Posisi tujuan untuk drop pada field tingkat-atas `hovered` di zona tertentu. */
export function dropTarget(form: FormDefinition, hovered: FieldAddress, zone: Zone): Target {
  const loc = locateField(form, hovered);
  if (zone === 'into' && isSection(loc.field)) return { parent: loc.field.id };
  return { parent: loc.parent, index: zone === 'before' ? loc.index : loc.index + 1 };
}

function listLength(form: FormDefinition, parent: string | undefined): number {
  if (parent === undefined) return form.fields.length;
  const f = findField(form, parent);
  if (f && isSection(f)) return f.children.length;
  return 0;
}

/**
 * Ubah posisi tujuan "sebelum/sesudah field X" menjadi target `moveField` (indeks dihitung setelah
 * field diangkat). `null` bila tidak ada perubahan atau perpindahan tidak diizinkan.
 */
export function resolveMove(form: FormDefinition, src: FieldAddress, target: Target): Target | null {
  const loc = locateField(form, src);
  let index = target.index;
  if (loc.parent === target.parent) {
    const raw = index ?? listLength(form, target.parent);
    index = loc.index < raw ? raw - 1 : raw;
    if (index === loc.index) return null;
  }
  const resolved: Target = { parent: target.parent, index };
  return canMoveField(form, src, resolved) ? resolved : null;
}
