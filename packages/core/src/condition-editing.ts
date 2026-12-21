/**
 * Model penyuntingan kondisi untuk builder: operator yang sah per tipe field,
 * pembuatan aturan, dan konversi antara `Condition` dan bentuk "grup datar".
 */
import type { Condition, Field, LeafCondition } from './schema.js';

export type LeafOp = LeafCondition['op'];

const COMPARABLE: LeafOp[] = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'empty', 'notEmpty'];

/** Operator yang masuk akal untuk field tersebut, mengikuti cara evaluator membandingkan nilainya. */
export function operatorsFor(field: Field): LeafOp[] {
  switch (field.type) {
    case 'number':
    case 'date':
      return COMPARABLE;
    case 'select':
      return 'multiple' in field && field.multiple
        ? ['contains', 'in', 'empty', 'notEmpty']
        : ['eq', 'neq', 'in', 'empty', 'notEmpty'];
    case 'checkbox':
      // eq true = dicentang; neq true = tidak dicentang (termasuk belum disentuh).
      return ['eq', 'neq'];
    case 'repeater':
      return ['empty', 'notEmpty'];
    case 'text':
      return ['eq', 'neq', 'contains', 'empty', 'notEmpty'];
    default:
      return ['eq', 'neq', 'empty', 'notEmpty'];
  }
}

function defaultValue(field: Field): string | number | boolean {
  switch (field.type) {
    case 'number':
      return 0;
    case 'date':
      return new Date().toISOString().slice(0, 10);
    case 'checkbox':
      return true;
    case 'select':
      return ('options' in field && field.options[0]?.value) || '';
    default:
      return '';
  }
}

/** Aturan untuk `field` dengan operator `op`; nilai lama dari `prev` dipertahankan bila tipenya cocok. */
export function buildRule(field: Field, op: LeafOp, prev?: LeafCondition): LeafCondition {
  const id = field.id;
  if (op === 'empty' || op === 'notEmpty') return { op, field: id };
  if (op === 'in') {
    return { op, field: id, values: prev?.op === 'in' ? prev.values : [defaultValue(field) as string] };
  }
  const fallback = defaultValue(field);
  const old = prev && 'value' in prev ? prev.value : undefined;
  if (field.type === 'checkbox') return { op, field: id, value: true };
  const keep =
    typeof old === typeof fallback &&
    (field.type !== 'select' || !('options' in field) || field.options.some((o) => o.value === old));
  return { op, field: id, value: keep ? (old as string | number) : fallback };
}

export function defaultRule(field: Field): LeafCondition {
  return buildRule(field, operatorsFor(field)[0]!);
}

export interface ConditionGroup {
  combinator: 'and' | 'or';
  rules: LeafCondition[];
}

const isLeaf = (c: Condition): c is LeafCondition => c.op !== 'and' && c.op !== 'or' && c.op !== 'not';

/**
 * Kondisi → grup datar yang bisa disunting. Mengembalikan `undefined` bila kondisinya
 * lebih rumit (bersarang atau memakai `not`) sehingga tidak bisa ditampilkan tanpa kehilangan makna.
 */
export function toGroup(cond: Condition | undefined): ConditionGroup | undefined {
  if (!cond) return { combinator: 'and', rules: [] };
  if (isLeaf(cond)) return { combinator: 'and', rules: [cond] };
  if ((cond.op === 'and' || cond.op === 'or') && cond.conditions.every(isLeaf)) {
    return { combinator: cond.op, rules: cond.conditions as LeafCondition[] };
  }
  return undefined;
}

/** Grup datar → kondisi paling ringkas: kosong → tidak ada, satu aturan → aturan itu sendiri. */
export function fromGroup(group: ConditionGroup): Condition | undefined {
  if (group.rules.length === 0) return undefined;
  if (group.rules.length === 1) return group.rules[0];
  return { op: group.combinator, conditions: group.rules };
}
