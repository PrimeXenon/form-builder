import type { Condition, Primitive, Values } from './schema.js';

/** Kosong secara umum: null, undefined, string kosong, atau array kosong. `false` dan `0` tidak kosong. */
export function isBlank(value: unknown): boolean {
  return value == null || value === '' || (Array.isArray(value) && value.length === 0);
}

function compare(a: unknown, b: Primitive): number | undefined {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  return undefined;
}

/** Evaluator murni, tanpa `eval`. Field yang tidak ada dianggap `undefined`. */
export function evaluateCondition(cond: Condition, values: Values): boolean {
  switch (cond.op) {
    case 'and':
      return cond.conditions.every((c) => evaluateCondition(c, values));
    case 'or':
      return cond.conditions.some((c) => evaluateCondition(c, values));
    case 'not':
      return !evaluateCondition(cond.condition, values);
    case 'empty':
      return isBlank(values[cond.field]);
    case 'notEmpty':
      return !isBlank(values[cond.field]);
    case 'eq':
      return values[cond.field] === cond.value;
    case 'neq':
      return values[cond.field] !== cond.value;
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const c = compare(values[cond.field], cond.value);
      if (c === undefined) return false;
      return cond.op === 'gt' ? c > 0 : cond.op === 'gte' ? c >= 0 : cond.op === 'lt' ? c < 0 : c <= 0;
    }
    case 'contains': {
      const v = values[cond.field];
      if (Array.isArray(v)) return v.includes(cond.value);
      if (typeof v === 'string' && typeof cond.value === 'string') return v.includes(cond.value);
      return false;
    }
    case 'in': {
      const v = values[cond.field];
      return Array.isArray(v) ? v.some((x) => cond.values.includes(x as Primitive)) : cond.values.includes(v as Primitive);
    }
  }
}

/** Semua id field yang dirujuk sebuah kondisi. */
export function collectConditionFields(cond: Condition): string[] {
  switch (cond.op) {
    case 'and':
    case 'or':
      return cond.conditions.flatMap(collectConditionFields);
    case 'not':
      return collectConditionFields(cond.condition);
    default:
      return [cond.field];
  }
}
