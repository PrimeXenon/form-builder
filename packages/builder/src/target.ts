import { findField, isSection, locateField, type FieldType, type FieldAddress, type FormDefinition, type Target } from '@form-builder/core';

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
