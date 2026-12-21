import type { FieldType } from '@form-builder/core';
import { strings } from './strings.js';

const FIELDS: FieldType[] = ['text', 'number', 'date', 'select', 'checkbox'];
const LAYOUT: FieldType[] = ['section', 'repeater'];

export function Palette({ onAdd }: { onAdd: (type: FieldType) => void }) {
  const group = (title: string, types: FieldType[]) => (
    <div class="fbb-group">
      <h3 class="fbb-heading">{title}</h3>
      <div class="fbb-palette-list">
        {types.map((t) => (
          <button type="button" class="fb-btn fbb-palette-item" data-type={t} key={t} onClick={() => onAdd(t)}>
            {strings.types[t]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <aside class="fbb-palette" aria-label={strings.palette}>
      {group(strings.paletteFields, FIELDS)}
      {group(strings.paletteLayout, LAYOUT)}
    </aside>
  );
}
