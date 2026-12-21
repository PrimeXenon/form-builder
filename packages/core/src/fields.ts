import type { Field, LeafField, RepeaterField } from './schema.js';

export type ValueField = LeafField | RepeaterField;

export function isSection(field: Field): field is Extract<Field, { type: 'section' }> {
  return field.type === 'section';
}

export function isRepeater(field: Field): field is RepeaterField {
  return field.type === 'repeater';
}

/** Semua field yang menyimpan nilai (menembus section). */
export function flattenFields(fields: readonly Field[]): ValueField[] {
  const out: ValueField[] = [];
  for (const f of fields) {
    if (isSection(f)) out.push(...flattenFields(f.children));
    else out.push(f);
  }
  return out;
}
