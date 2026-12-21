import type { FieldAddress } from '@form-builder/core';
import { FormView, type FieldWrapperInfo } from '@form-builder/ui-shared';
import type { Actions, BuilderState } from './controller.js';
import { strings } from './strings.js';
import { sameAddress } from './target.js';

/** Klik di toolbar tidak boleh sampai ke kanvas (yang membatalkan seleksi). */
const stop = (e: Event) => e.stopPropagation();

function Toolbar({ address, state, actions }: { address: FieldAddress; state: BuilderState; actions: Actions }) {
  const confirming = state.pendingDelete !== null && sameAddress(state.pendingDelete, address);
  if (confirming) {
    return (
      <div class="fbb-toolbar" role="alertdialog" aria-label={strings.remove} onClick={stop}>
        <span class="fbb-toolbar-note">
          {strings.referencedBy(state.referenceCount)} {strings.confirmRemove}
        </span>
        <button type="button" class="fb-btn fb-btn-danger" onClick={() => actions.confirmRemove(address)}>
          {strings.remove}
        </button>
        <button type="button" class="fb-btn" onClick={actions.cancelRemove}>
          {strings.cancel}
        </button>
      </div>
    );
  }
  return (
    <div class="fbb-toolbar" role="toolbar" aria-label={strings.fieldSettings} onClick={stop}>
      <button type="button" class="fb-btn" aria-label={strings.moveUp} title={strings.moveUp} onClick={() => actions.move(address, -1)}>
        ↑
      </button>
      <button type="button" class="fb-btn" aria-label={strings.moveDown} title={strings.moveDown} onClick={() => actions.move(address, 1)}>
        ↓
      </button>
      <button type="button" class="fb-btn" aria-label={strings.duplicate} title={strings.duplicate} onClick={() => actions.duplicate(address)}>
        ⧉
      </button>
      <button type="button" class="fb-btn fb-btn-danger" aria-label={strings.remove} title={strings.remove} onClick={() => actions.remove(address)}>
        ✕
      </button>
    </div>
  );
}

export function Canvas({ state, actions }: { state: BuilderState; actions: Actions }) {
  const { form, selected } = state;

  const wrap = ({ field, address, node }: FieldWrapperInfo) => {
    const isSelected = sameAddress(address, selected);
    return (
      <div class="fbb-node" data-selected={isSelected ? 'true' : 'false'} data-kind={field.type}>
        {/* Lapisan klik ditaruh sebelum isi: field di dalam section tetap berada di atasnya. */}
        <div
          class="fbb-hit"
          role="button"
          tabIndex={0}
          aria-pressed={isSelected}
          aria-label={strings.selectField(field.label)}
          onClick={(e) => {
            e.stopPropagation();
            actions.select(address);
          }}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              actions.select(address);
            } else if (e.key === 'Delete' && isSelected) {
              actions.remove(address);
            } else if (e.key === 'Escape') {
              actions.select(null);
            }
          }}
        />
        {node}
        {isSelected && <Toolbar address={address} state={state} actions={actions} />}
      </div>
    );
  };

  return (
    <main class="fbb-canvas" onClick={() => actions.select(null)}>
      <div class="fbb-paper">
        <FormView form={form} values={{}} design disabled fieldWrapper={wrap} />
        {form.fields.length === 0 && <p class="fb-design-empty">{strings.canvasEmpty}</p>}
      </div>
    </main>
  );
}
