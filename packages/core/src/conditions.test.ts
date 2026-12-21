import { describe, expect, it } from 'vitest';
import type { Condition } from './schema.js';
import { collectConditionFields, evaluateCondition, isBlank } from './conditions.js';

describe('isBlank', () => {
  it('menganggap null, undefined, "" dan [] kosong, tetapi bukan 0 atau false', () => {
    expect([null, undefined, '', []].every(isBlank)).toBe(true);
    expect([0, false, 'a', [1]].some(isBlank)).toBe(false);
  });
});

describe('evaluateCondition', () => {
  const values = { umur: 20, nama: 'Budi', hobi: ['baca', 'musik'], tgl: '2026-05-01', kosong: '' };

  it('eq / neq', () => {
    expect(evaluateCondition({ op: 'eq', field: 'nama', value: 'Budi' }, values)).toBe(true);
    expect(evaluateCondition({ op: 'neq', field: 'nama', value: 'Budi' }, values)).toBe(false);
  });

  it('perbandingan angka dan string (tanggal ISO)', () => {
    expect(evaluateCondition({ op: 'gte', field: 'umur', value: 20 }, values)).toBe(true);
    expect(evaluateCondition({ op: 'lt', field: 'umur', value: 20 }, values)).toBe(false);
    expect(evaluateCondition({ op: 'gt', field: 'tgl', value: '2026-01-01' }, values)).toBe(true);
  });

  it('perbandingan antar tipe berbeda → false', () => {
    expect(evaluateCondition({ op: 'gt', field: 'nama', value: 1 }, values)).toBe(false);
    expect(evaluateCondition({ op: 'gt', field: 'tidakAda', value: 1 }, values)).toBe(false);
  });

  it('contains pada array dan string', () => {
    expect(evaluateCondition({ op: 'contains', field: 'hobi', value: 'baca' }, values)).toBe(true);
    expect(evaluateCondition({ op: 'contains', field: 'nama', value: 'ud' }, values)).toBe(true);
    expect(evaluateCondition({ op: 'contains', field: 'hobi', value: 'olahraga' }, values)).toBe(false);
  });

  it('in untuk nilai tunggal dan array', () => {
    expect(evaluateCondition({ op: 'in', field: 'nama', values: ['Budi', 'Ani'] }, values)).toBe(true);
    expect(evaluateCondition({ op: 'in', field: 'hobi', values: ['musik'] }, values)).toBe(true);
    expect(evaluateCondition({ op: 'in', field: 'nama', values: ['Ani'] }, values)).toBe(false);
  });

  it('empty / notEmpty', () => {
    expect(evaluateCondition({ op: 'empty', field: 'kosong' }, values)).toBe(true);
    expect(evaluateCondition({ op: 'empty', field: 'tidakAda' }, values)).toBe(true);
    expect(evaluateCondition({ op: 'notEmpty', field: 'nama' }, values)).toBe(true);
  });

  it('and / or / not bersarang', () => {
    const cond: Condition = {
      op: 'and',
      conditions: [
        { op: 'gte', field: 'umur', value: 17 },
        { op: 'or', conditions: [{ op: 'eq', field: 'nama', value: 'X' }, { op: 'not', condition: { op: 'empty', field: 'hobi' } }] },
      ],
    };
    expect(evaluateCondition(cond, values)).toBe(true);
  });
});

describe('collectConditionFields', () => {
  it('mengumpulkan semua field yang dirujuk', () => {
    const ids = collectConditionFields({
      op: 'and',
      conditions: [
        { op: 'eq', field: 'a', value: 1 },
        { op: 'not', condition: { op: 'empty', field: 'b' } },
      ],
    });
    expect(ids).toEqual(['a', 'b']);
  });
});
