import type { FieldType } from '@form-builder/core';
import type { Actions } from './controller.js';
import { strings } from './strings.js';
import { clearHints } from './dnd.js';
import { DRAG_TYPE } from './target.js';

const FIELDS: FieldType[] = ['text', 'number', 'date', 'select', 'checkbox'];
const LAYOUT: FieldType[] = ['section', 'repeater'];

export function Palette({ actions }: { actions: Actions }) {
  const group = (title: string, types: FieldType[]) => (
    <div class="fbb-group">
      <h3 class="fbb-heading">{title}</h3>
      <div class="fbb-palette-list">
        {types.map((t) => (
          <button
            type="button"
            class="fb-btn fbb-palette-item"
            data-type={t}
            key={t}
            draggable
            onClick={() => actions.add(t)}
            onDragStart={(e) => {
              actions.dragStart({ kind: 'new', type: t });
              if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'copy';
                e.dataTransfer.setData(DRAG_TYPE, t);
                e.dataTransfer.setData('text/plain', strings.types[t] ?? t); // Firefox butuh data
              }
            }}
            onDragEnd={(e) => {
              // Seretan dibatalkan atau dilepas di luar kanvas: penanda drop tidak boleh tertinggal.
              actions.dragEnd();
              clearHints(e.currentTarget);
            }}
          >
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
