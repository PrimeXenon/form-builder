import { conditionCandidates, findField, type FieldAddress, type FieldPatch, type FieldType } from '@form-builder/core';
import { useState } from 'preact/hooks';
import type { Actions, BuilderState } from './controller.js';
import { ConditionEditor } from './ConditionEditor.js';
import { OptionsEditor } from './OptionsEditor.js';
import { CheckRow, DateRow, IdRow, NumberRow, TextRow } from './props.js';
import { strings } from './strings.js';
import { addressKey, sameAddress } from './target.js';

const LEAF_TYPES: FieldType[] = ['text', 'number', 'date', 'select', 'checkbox'];

function FormPanel({ state, actions }: { state: BuilderState; actions: Actions }) {
  return (
    <section class="fbb-group">
      <h3 class="fbb-heading">{strings.formSettings}</h3>
      <TextRow id="fbp-title" label={strings.title} value={state.form.title} onInput={(title) => actions.setMeta({ title })} />
      <TextRow id="fbp-desc" label={strings.description} multiline value={state.form.description} onInput={(description) => actions.setMeta({ description })} />
    </section>
  );
}

function ConditionSection({ field, address, state, actions }: { field: any; address: FieldAddress; state: BuilderState; actions: Actions }) {
  const candidates = conditionCandidates(state.form, address);
  return (
    <div class="fbb-group">
      <h4 class="fbb-heading">{strings.conditions}</h4>
      <ConditionEditor
        title={strings.showWhen}
        emptyText={strings.alwaysShown}
        value={field.visibleWhen}
        candidates={candidates}
        onChange={(visibleWhen) => actions.update(address, { visibleWhen })}
      />
      {field.type !== 'section' && (
        <ConditionEditor
          title={strings.requiredWhen}
          emptyText={strings.neverRequiredByRule}
          value={field.requiredWhen}
          candidates={candidates}
          onChange={(requiredWhen) => actions.update(address, { requiredWhen })}
        />
      )}
    </div>
  );
}

function ColumnsEditor({ table, state, actions }: { table: any; state: BuilderState; actions: Actions }) {
  const [type, setType] = useState<FieldType>('text');
  const cols: any[] = table.columns;
  return (
    <div class="fbb-group">
      <h4 class="fbb-heading">{strings.columns}</h4>
      <ul class="fbb-cols">
        {cols.map((c) => {
          const addr: FieldAddress = { id: c.id, parent: table.id };
          const confirming = state.pendingDelete && sameAddress(state.pendingDelete, addr);
          return (
            <li class="fbb-col" key={c.id}>
              <button type="button" class="fb-btn fbb-col-name" onClick={() => actions.select(addr)}>
                {c.label}
              </button>
              <button type="button" class="fb-btn" aria-label={strings.moveUp} onClick={() => actions.move(addr, -1)}>
                ↑
              </button>
              <button type="button" class="fb-btn" aria-label={strings.moveDown} onClick={() => actions.move(addr, 1)}>
                ↓
              </button>
              {confirming ? (
                <>
                  <button type="button" class="fb-btn fb-btn-danger" onClick={() => actions.confirmRemove(addr)}>
                    {strings.remove}
                  </button>
                  <button type="button" class="fb-btn" onClick={actions.cancelRemove}>
                    {strings.cancel}
                  </button>
                </>
              ) : (
                <button type="button" class="fb-btn fb-btn-danger" aria-label={strings.remove} disabled={cols.length <= 1} onClick={() => actions.remove(addr)}>
                  ✕
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {state.pendingDelete && typeof state.pendingDelete !== 'string' && state.pendingDelete.parent === table.id && (
        <p class="fb-desc">{strings.referencedBy(state.referenceCount)}</p>
      )}
      <div class="fbb-col">
        <select class="fb-select" aria-label={strings.addColumn} value={type} onChange={(e) => setType(e.currentTarget.value as FieldType)}>
          {LEAF_TYPES.map((t) => (
            <option value={t} key={t} selected={t === type}>
              {strings.types[t]}
            </option>
          ))}
        </select>
        <button type="button" class="fb-btn" onClick={() => actions.addColumn(table.id, type)}>
          {strings.addColumn}
        </button>
      </div>
    </div>
  );
}

function FieldPanel({ field, address, state, actions }: { field: any; address: FieldAddress; state: BuilderState; actions: Actions }) {
  const set = (patch: FieldPatch) => actions.update(address, patch);
  const text = (v: string) => (v === '' ? undefined : v);
  const isColumn = typeof address !== 'string';
  const type: string = field.type;
  const hasRequired = type !== 'section';

  return (
    <section class="fbb-group">
      <h3 class="fbb-heading">
        {strings.fieldSettings}: {strings.types[type] ?? type}
      </h3>
      {isColumn && (
        <p class="fb-desc">
          {strings.columnOf(findField(state.form, address.parent)?.label ?? address.parent)}{' '}
          <button type="button" class="fb-btn" onClick={() => actions.select(address.parent)}>
            {strings.backToTable}
          </button>
        </p>
      )}
      <TextRow id="fbp-label" label={strings.label} value={field.label} onInput={(label) => set({ label })} />
      <IdRow id="fbp-id" label={strings.id} hint={strings.idHint} value={field.id} onCommit={(id) => actions.rename(address, id)} />
      {!isColumn && <TextRow id="fbp-description" label={strings.description} multiline value={field.description} onInput={(v) => set({ description: text(v) })} />}
      {hasRequired && <CheckRow id="fbp-required" label={strings.required} value={field.required} onInput={(required) => set({ required })} />}

      {type === 'text' && (
        <>
          <TextRow id="fbp-placeholder" label={strings.placeholder} value={field.placeholder} onInput={(v) => set({ placeholder: text(v) })} />
          <CheckRow id="fbp-multiline" label={strings.multiline} value={field.multiline} onInput={(multiline) => set({ multiline })} />
          <NumberRow id="fbp-minlength" label={strings.minLength} min={0} value={field.minLength} onInput={(minLength) => set({ minLength })} />
          <NumberRow id="fbp-maxlength" label={strings.maxLength} min={1} value={field.maxLength} onInput={(maxLength) => set({ maxLength })} />
          <TextRow id="fbp-pattern" label={strings.pattern} value={field.pattern} onInput={(v) => set({ pattern: text(v) })} />
        </>
      )}
      {type === 'number' && (
        <>
          <TextRow id="fbp-placeholder" label={strings.placeholder} value={field.placeholder} onInput={(v) => set({ placeholder: text(v) })} />
          <CheckRow id="fbp-integer" label={strings.integer} value={field.integer} onInput={(integer) => set({ integer })} />
          <NumberRow id="fbp-min" label={strings.min} value={field.min} onInput={(min) => set({ min })} />
          <NumberRow id="fbp-max" label={strings.max} value={field.max} onInput={(max) => set({ max })} />
        </>
      )}
      {type === 'date' && (
        <>
          <DateRow id="fbp-min" label={strings.min} value={field.min} onInput={(min) => set({ min })} />
          <DateRow id="fbp-max" label={strings.max} value={field.max} onInput={(max) => set({ max })} />
        </>
      )}
      {type === 'select' && (
        <>
          <CheckRow id="fbp-multiple" label={strings.multiple} value={field.multiple} onInput={(multiple) => set({ multiple })} />
          <OptionsEditor field={field} address={address} actions={actions} />
        </>
      )}
      {type === 'repeater' && (
        <>
          <NumberRow id="fbp-minrows" label={strings.minRows} min={0} value={field.minRows} onInput={(minRows) => set({ minRows })} />
          <NumberRow id="fbp-maxrows" label={strings.maxRows} min={1} value={field.maxRows} onInput={(maxRows) => set({ maxRows })} />
          <ColumnsEditor table={field} state={state} actions={actions} />
        </>
      )}
      <ConditionSection field={field} address={address} state={state} actions={actions} />
    </section>
  );
}

export function Panel({ state, actions }: { state: BuilderState; actions: Actions }) {
  const { form, selected, issues } = state;
  const field = selected ? findField(form, selected) : undefined;
  return (
    <aside class="fbb-panel" aria-label={strings.fieldSettings}>
      {field && selected ? (
        <FieldPanel key={addressKey(selected)} field={field} address={selected} state={state} actions={actions} />
      ) : (
        <FormPanel state={state} actions={actions} />
      )}
      {issues.length > 0 && (
        <section class="fbb-issues" role="alert">
          <h3 class="fbb-heading">{strings.issues}</h3>
          <ul>
            {issues.map((i, n) => (
              <li key={n}>
                {i.path && <code>{i.path}</code>} {i.message}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
