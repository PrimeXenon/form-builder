import type { FieldAddress, Target } from '@form-builder/core';
import { FormView, PaperViewer, type FieldWrapperInfo } from '@form-builder/ui-shared';
import type { Actions, BuilderState } from './controller.js';
import { strings } from './strings.js';
import { accepts, clearHints } from './dnd.js';
import { DRAG_TYPE, dropTarget, resolveMove, sameAddress, zoneFor, type DragPayload } from './target.js';

/** Klik di toolbar tidak boleh sampai ke kanvas (yang membatalkan seleksi). */
const stop = (e: Event) => e.stopPropagation();

/** Toolbar zoom ada di dalam kanvas tetapi bukan bagian dari kertas: klik dan drop di sana diabaikan. */
const onZoombar = (e: Event) => !!(e.target as Element).closest('.fb-zoombar');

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

  const allowed = (drag: DragPayload, target: Target) =>
    drag.kind === 'new' || resolveMove(form, drag.address, target) !== null;

  const execute = (drag: DragPayload, target: Target) => {
    if (drag.kind === 'new') actions.dropNew(drag.type, target);
    else {
      const resolved = resolveMove(form, drag.address, target);
      if (resolved) actions.dropMove(drag.address, resolved);
    }
  };

  /** Target drop untuk pointer di atas field tingkat-atas `address`. */
  const targetAt = (e: DragEvent, address: FieldAddress, isSection: boolean) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const zone = zoneFor(e.clientY - rect.top, rect.height, isSection);
    return { zone, target: dropTarget(form, address, zone) };
  };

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
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            actions.dragStart({ kind: 'move', address });
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData(DRAG_TYPE, field.id);
              e.dataTransfer.setData('text/plain', field.label);
              const node = e.currentTarget.parentElement;
              if (node) e.dataTransfer.setDragImage(node, 12, 12);
            }
          }}
          onDragEnd={(e) => {
            actions.dragEnd();
            clearHints(e.currentTarget);
          }}
          onDragOver={(e) => {
            const drag = actions.getDrag();
            if (!drag || !accepts(e)) return;
            e.stopPropagation(); // jangan sampai dianggap "akhir form" oleh kanvas
            const { zone, target } = targetAt(e, address, field.type === 'section');
            if (!allowed(drag, target)) return clearHints(e.currentTarget);
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = drag.kind === 'new' ? 'copy' : 'move';
            const node = e.currentTarget.parentElement!;
            if (node.dataset.drop !== zone) {
              clearHints(e.currentTarget);
              node.dataset.drop = zone;
            }
          }}
          onDrop={(e) => {
            const drag = actions.getDrag();
            if (!drag || !accepts(e)) return;
            e.preventDefault();
            e.stopPropagation();
            const { target } = targetAt(e, address, field.type === 'section');
            clearHints(e.currentTarget);
            actions.dragEnd();
            execute(drag, target);
          }}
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
    <PaperViewer
      page={form.page}
      zoom={state.zoom}
      onZoom={actions.setZoom}
      class="fbb-canvas"
      sheetClass="fbb-paper"
      rootProps={{
        role: 'main',
        onClick: (e) => {
          if (!onZoombar(e)) actions.select(null);
        },
        onDragOver: (e) => {
          const drag = actions.getDrag();
          if (!drag || !accepts(e) || onZoombar(e)) return;
          if (!allowed(drag, {})) return clearHints(e.currentTarget);
          e.preventDefault(); // di luar field mana pun → tambah di akhir form
          const paper = e.currentTarget.querySelector<HTMLElement>('.fbb-paper')!;
          if (paper.dataset.drop !== 'end') {
            clearHints(e.currentTarget);
            paper.dataset.drop = 'end';
          }
        },
        onDragLeave: (e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) clearHints(e.currentTarget);
        },
        onDrop: (e) => {
          const drag = actions.getDrag();
          if (!drag || !accepts(e) || onZoombar(e)) return;
          e.preventDefault();
          clearHints(e.currentTarget);
          actions.dragEnd();
          execute(drag, {});
        },
      }}
    >
      <FormView form={form} values={{}} design disabled fieldWrapper={wrap} />
      {form.fields.length === 0 && <p class="fb-design-empty">{strings.canvasEmpty}</p>}
    </PaperViewer>
  );
}
