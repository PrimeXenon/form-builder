import {
  buildRule,
  defaultRule,
  fromGroup,
  operatorsFor,
  toGroup,
  type Condition,
  type ConditionCandidate,
  type ConditionGroup,
  type Field,
  type LeafCondition,
  type LeafOp,
} from '@form-builder/core';
import { NumInput } from './props.js';
import { opLabel, strings } from './strings.js';

interface Props {
  title: string;
  emptyText: string;
  value: Condition | undefined;
  candidates: ConditionCandidate[];
  onChange: (next: Condition | undefined) => void;
}

const isMultiple = (f: Field) => f.type === 'select' && 'multiple' in f && !!f.multiple;
const optionsOf = (f: Field) => (f.type === 'select' && 'options' in f ? f.options : []);

function ValueEditor({ field, rule, onChange }: { field: Field; rule: LeafCondition; onChange: (r: LeafCondition) => void }) {
  if (rule.op === 'empty' || rule.op === 'notEmpty') return null;
  if (field.type === 'checkbox') return null; // nilainya tersirat dari operator

  if (rule.op === 'in') {
    const chosen = rule.values;
    return (
      <div class="fb-choices" role="group" aria-label={strings.condValue}>
        {optionsOf(field).map((o) => (
          <label class="fb-check" key={o.value}>
            <input
              type="checkbox"
              checked={chosen.includes(o.value)}
              onChange={(e) => {
                const next = e.currentTarget.checked ? [...chosen, o.value] : chosen.filter((v) => v !== o.value);
                // Urutan mengikuti urutan opsi pada field.
                onChange({ ...rule, values: optionsOf(field).map((x) => x.value).filter((v) => next.includes(v)) });
              }}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    );
  }

  if (!('value' in rule)) return null;
  const value = rule.value;
  const set = (v: string | number) => onChange({ ...rule, value: v });

  if (field.type === 'number') {
    return <NumInput ariaLabel={strings.condValue} value={typeof value === 'number' ? value : 0} onInput={(v) => set(v ?? 0)} />;
  }
  if (field.type === 'date') {
    return <input class="fb-input" type="date" aria-label={strings.condValue} value={typeof value === 'string' ? value : ''} onInput={(e) => set(e.currentTarget.value)} />;
  }
  if (field.type === 'select') {
    const options = optionsOf(field);
    const known = options.some((o) => o.value === value);
    return (
      <select class="fb-select" aria-label={strings.condValue} onChange={(e) => set(e.currentTarget.value)}>
        {!known && (
          <option value={String(value)} selected>
            {strings.staleValue(String(value))}
          </option>
        )}
        {options.map((o) => (
          <option value={o.value} key={o.value} selected={o.value === value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  return <input class="fb-input" type="text" aria-label={strings.condValue} value={String(value ?? '')} onInput={(e) => set(e.currentTarget.value)} />;
}

function Rule({ rule, candidates, onChange, onRemove }: { rule: LeafCondition; candidates: ConditionCandidate[]; onChange: (r: LeafCondition) => void; onRemove: () => void }) {
  const current = candidates.find((c) => c.id === rule.field);
  const remove = (
    <button type="button" class="fb-btn fb-btn-danger fbb-rule-remove" aria-label={strings.removeCondition} onClick={onRemove}>
      ✕
    </button>
  );
  if (!current) {
    return (
      <li class="fbb-rule">
        <p class="fb-desc">{strings.unavailableField(rule.field)}</p>
        {remove}
      </li>
    );
  }
  const field = current.field;
  return (
    <li class="fbb-rule">
      <select
        class="fb-select"
        aria-label={strings.condField}
        onChange={(e) => {
          const next = candidates.find((c) => c.id === e.currentTarget.value);
          if (next) onChange(defaultRule(next.field));
        }}
      >
        {candidates.map((c) => (
          <option value={c.id} key={c.id} selected={c.id === rule.field}>
            {c.field.label} ({c.id})
          </option>
        ))}
      </select>
      <select class="fb-select" aria-label={strings.condOperator} onChange={(e) => onChange(buildRule(field, e.currentTarget.value as LeafOp, rule))}>
        {operatorsFor(field).map((op) => (
          <option value={op} key={op} selected={op === rule.op}>
            {opLabel(field.type, isMultiple(field), op)}
          </option>
        ))}
      </select>
      <ValueEditor field={field} rule={rule} onChange={onChange} />
      {remove}
    </li>
  );
}

/**
 * Editor kondisi berbentuk daftar aturan datar (semua / salah satu).
 * Kondisi yang bersarang atau memakai `not` ditampilkan apa adanya dan hanya bisa dihapus.
 */
export function ConditionEditor({ title, emptyText, value, candidates, onChange }: Props) {
  const group = toGroup(value);
  const commit = (g: ConditionGroup) => onChange(fromGroup(g));

  if (!group) {
    return (
      <div class="fbb-cond">
        <h5 class="fbb-subheading">{title}</h5>
        <p class="fb-desc">{strings.complexCondition}</p>
        <button type="button" class="fb-btn" onClick={() => onChange(undefined)}>
          {strings.clearCondition}
        </button>
      </div>
    );
  }

  return (
    <div class="fbb-cond">
      <h5 class="fbb-subheading">{title}</h5>
      {group.rules.length === 0 ? (
        <p class="fb-desc">{emptyText}</p>
      ) : (
        <>
          {group.rules.length > 1 && (
            <select class="fb-select" aria-label={strings.combinatorLabel} onChange={(e) => commit({ ...group, combinator: e.currentTarget.value as 'and' | 'or' })}>
              <option value="and" selected={group.combinator === 'and'}>
                {strings.all}
              </option>
              <option value="or" selected={group.combinator === 'or'}>
                {strings.any}
              </option>
            </select>
          )}
          <ul class="fbb-rules">
            {group.rules.map((rule, i) => (
              <Rule
                key={i}
                rule={rule}
                candidates={candidates}
                onChange={(r) => commit({ ...group, rules: group.rules.map((x, j) => (j === i ? r : x)) })}
                onRemove={() => commit({ ...group, rules: group.rules.filter((_, j) => j !== i) })}
              />
            ))}
          </ul>
        </>
      )}
      <button
        type="button"
        class="fb-btn"
        disabled={candidates.length === 0}
        title={candidates.length === 0 ? strings.noCandidates : undefined}
        onClick={() => commit({ ...group, rules: [...group.rules, defaultRule(candidates[0]!.field)] })}
      >
        {strings.addCondition}
      </button>
    </div>
  );
}
