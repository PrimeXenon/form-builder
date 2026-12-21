import { describe, expect, it } from 'vitest';
import { evaluateCondition } from './conditions.js';
import { buildRule, defaultRule, fromGroup, operatorsFor, toGroup } from './condition-editing.js';
import { conditionCandidates, findField, updateOption } from './ops.js';
import { parseFormDefinition } from './parse.js';
import type { Condition, Field, FormDefinition } from './schema.js';

const f = (x: unknown) => x as Field;

describe('operatorsFor', () => {
  it('operator sesuai tipe field', () => {
    expect(operatorsFor(f({ type: 'number', id: 'n', label: 'N' }))).toContain('gte');
    expect(operatorsFor(f({ type: 'text', id: 't', label: 'T' }))).toContain('contains');
    expect(operatorsFor(f({ type: 'text', id: 't', label: 'T' }))).not.toContain('gt');
    expect(operatorsFor(f({ type: 'checkbox', id: 'c', label: 'C' }))).toEqual(['eq', 'neq']);
    expect(operatorsFor(f({ type: 'repeater', id: 'r', label: 'R', columns: [] }))).toEqual(['empty', 'notEmpty']);
    expect(operatorsFor(f({ type: 'x-foo', id: 'x', label: 'X' }))).toEqual(['eq', 'neq', 'empty', 'notEmpty']);
  });

  it('select tunggal vs ganda', () => {
    const single = f({ type: 'select', id: 's', label: 'S', options: [{ value: 'a', label: 'A' }] });
    const multi = f({ type: 'select', id: 's', label: 'S', multiple: true, options: [{ value: 'a', label: 'A' }] });
    expect(operatorsFor(single)).toEqual(['eq', 'neq', 'in', 'empty', 'notEmpty']);
    expect(operatorsFor(multi)).toEqual(['contains', 'in', 'empty', 'notEmpty']);
  });
});

describe('buildRule / defaultRule', () => {
  const select = f({ type: 'select', id: 's', label: 'S', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] });
  const number = f({ type: 'number', id: 'n', label: 'N' });

  it('nilai bawaan sesuai tipe', () => {
    expect(defaultRule(select)).toEqual({ op: 'eq', field: 's', value: 'a' });
    expect(defaultRule(number)).toEqual({ op: 'eq', field: 'n', value: 0 });
    expect(defaultRule(f({ type: 'checkbox', id: 'c', label: 'C' }))).toEqual({ op: 'eq', field: 'c', value: true });
    expect(defaultRule(f({ type: 'text', id: 't', label: 'T' }))).toEqual({ op: 'eq', field: 't', value: '' });
    expect(defaultRule(f({ type: 'date', id: 'd', label: 'D' })).op).toBe('eq');
  });

  it('operator empty/notEmpty tidak membawa nilai; in membawa daftar', () => {
    expect(buildRule(select, 'empty')).toEqual({ op: 'empty', field: 's' });
    expect(buildRule(select, 'in')).toEqual({ op: 'in', field: 's', values: ['a'] });
  });

  it('mempertahankan nilai lama bila tipenya cocok, mengganti bila tidak', () => {
    expect(buildRule(select, 'neq', { op: 'eq', field: 's', value: 'b' })).toEqual({ op: 'neq', field: 's', value: 'b' });
    // nilai bukan opsi yang ada → kembali ke bawaan
    expect(buildRule(select, 'eq', { op: 'eq', field: 's', value: 'zzz' })).toEqual({ op: 'eq', field: 's', value: 'a' });
    expect(buildRule(number, 'gte', { op: 'eq', field: 'n', value: 7 })).toEqual({ op: 'gte', field: 'n', value: 7 });
    // setelah empty tidak ada nilai lama → bawaan
    expect(buildRule(number, 'gt', { op: 'empty', field: 'n' })).toEqual({ op: 'gt', field: 'n', value: 0 });
    expect(buildRule(select, 'in', { op: 'in', field: 's', values: ['b'] })).toEqual({ op: 'in', field: 's', values: ['b'] });
  });

  it('aturan hasil build selalu valid terhadap skema dan bisa dievaluasi', () => {
    const form = parseFormDefinition({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'select', id: 's', label: 'S', options: [{ value: 'a', label: 'A' }] },
        { type: 'number', id: 'n', label: 'N' },
        { type: 'checkbox', id: 'c', label: 'C' },
        { type: 'text', id: 'x', label: 'X' },
      ],
    });
    expect(form.success).toBe(true);
    if (!form.success) return;
    for (const field of form.data.fields) {
      for (const op of operatorsFor(field)) {
        const rule = buildRule(field, op);
        const withRule = parseFormDefinition({ ...form.data, fields: [...form.data.fields, { type: 'text', id: 'target', label: 'T', visibleWhen: rule }] });
        expect(withRule.success, `${field.type}/${op}`).toBe(true);
        expect(() => evaluateCondition(rule, {})).not.toThrow();
      }
    }
  });

  it('checkbox: eq true = dicentang, neq true = belum/tidak dicentang', () => {
    const c = f({ type: 'checkbox', id: 'c', label: 'C' });
    const checked = buildRule(c, 'eq');
    const unchecked = buildRule(c, 'neq');
    expect(evaluateCondition(checked, { c: true })).toBe(true);
    expect(evaluateCondition(checked, { c: false })).toBe(false);
    expect(evaluateCondition(unchecked, {})).toBe(true);
    expect(evaluateCondition(unchecked, { c: false })).toBe(true);
    expect(evaluateCondition(unchecked, { c: true })).toBe(false);
  });
});

describe('toGroup / fromGroup', () => {
  const a = { op: 'eq', field: 'a', value: 1 } as const;
  const b = { op: 'notEmpty', field: 'b' } as const;

  it('tidak ada kondisi, satu aturan, dan grup datar', () => {
    expect(toGroup(undefined)).toEqual({ combinator: 'and', rules: [] });
    expect(toGroup(a)).toEqual({ combinator: 'and', rules: [a] });
    expect(toGroup({ op: 'or', conditions: [a, b] })).toEqual({ combinator: 'or', rules: [a, b] });
  });

  it('kondisi rumit (not, bersarang) → undefined agar tidak kehilangan makna', () => {
    expect(toGroup({ op: 'not', condition: a })).toBeUndefined();
    expect(toGroup({ op: 'and', conditions: [a, { op: 'or', conditions: [a, b] }] })).toBeUndefined();
  });

  it('fromGroup: kosong → tidak ada, satu → aturan itu sendiri, banyak → and/or', () => {
    expect(fromGroup({ combinator: 'and', rules: [] })).toBeUndefined();
    expect(fromGroup({ combinator: 'or', rules: [a] })).toEqual(a);
    expect(fromGroup({ combinator: 'or', rules: [a, b] })).toEqual({ op: 'or', conditions: [a, b] });
  });

  it('bolak-balik tidak mengubah kondisi', () => {
    const cond: Condition = { op: 'and', conditions: [a, b] };
    expect(fromGroup(toGroup(cond)!)).toEqual(cond);
  });
});

function form(): FormDefinition {
  const r = parseFormDefinition({
    schemaVersion: 1,
    title: 'T',
    fields: [
      { type: 'select', id: 'status', label: 'Status', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
      { type: 'section', id: 'sec', label: 'Sec', children: [{ type: 'text', id: 'inner', label: 'Inner' }] },
      { type: 'text', id: 'catatan', label: 'Catatan', visibleWhen: { op: 'in', field: 'status', values: ['a', 'b'] } },
      {
        type: 'repeater',
        id: 'barang',
        label: 'Barang',
        columns: [
          { type: 'text', id: 'nama', label: 'Nama' },
          { type: 'select', id: 'jenis', label: 'Jenis', options: [{ value: 'x', label: 'X' }] },
          { type: 'text', id: 'ket', label: 'Ket', visibleWhen: { op: 'eq', field: 'jenis', value: 'x' } },
        ],
      },
    ],
  });
  if (!r.success) throw new Error(JSON.stringify(r.issues));
  return r.data;
}

describe('conditionCandidates', () => {
  const ids = (x: { id: string }[]) => x.map((c) => c.id);

  it('field tingkat-atas: urutan dokumen, tanpa section dan tanpa dirinya sendiri', () => {
    expect(ids(conditionCandidates(form(), 'catatan'))).toEqual(['status', 'inner', 'barang']);
  });

  it('section tidak boleh bergantung pada isinya sendiri', () => {
    expect(ids(conditionCandidates(form(), 'sec'))).toEqual(['status', 'catatan', 'barang']);
  });

  it('kolom tabel: kolom saudara dulu, lalu field tingkat-atas', () => {
    expect(ids(conditionCandidates(form(), { id: 'ket', parent: 'barang' }))).toEqual([
      'nama', 'jenis', 'status', 'inner', 'catatan', 'barang',
    ]);
  });

  it('field tingkat-atas yang bernama sama dengan kolom tidak ditawarkan (tertimpa kolom)', () => {
    const f = parseFormDefinition({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'text', id: 'nama', label: 'Nama root' },
        { type: 'repeater', id: 'r', label: 'R', columns: [{ type: 'text', id: 'nama', label: 'Nama kolom' }, { type: 'text', id: 'x', label: 'X' }] },
      ],
    });
    if (!f.success) throw new Error('x');
    const out = conditionCandidates(f.data, { id: 'x', parent: 'r' });
    expect(out.map((c) => c.id)).toEqual(['nama', 'r']);
    expect(out[0]!.field.label).toBe('Nama kolom');
  });
});

describe('updateOption', () => {
  const opts = (f: FormDefinition, id = 'status') => (findField(f, id) as any).options;

  it('mengubah label tanpa menyentuh kondisi', () => {
    const next = updateOption(form(), 'status', 'a', { label: 'Aktif' });
    expect(opts(next)[0]).toEqual({ value: 'a', label: 'Aktif' });
    expect(findField(next, 'catatan')?.visibleWhen).toEqual(form().fields[2]!.visibleWhen);
  });

  it('mengubah nilai memperbarui kondisi yang membandingkannya (in)', () => {
    const next = updateOption(form(), 'status', 'a', { value: 'aktif' });
    expect(opts(next).map((o: any) => o.value)).toEqual(['aktif', 'b']);
    expect(findField(next, 'catatan')?.visibleWhen).toEqual({ op: 'in', field: 'status', values: ['aktif', 'b'] });
    expect(parseFormDefinition(next).success).toBe(true);
  });

  it('memperbarui kondisi kolom pada opsi kolom, dan hanya di tabel itu', () => {
    const next = updateOption(form(), { id: 'jenis', parent: 'barang' }, 'x', { value: 'y' });
    expect(findField(next, { id: 'ket', parent: 'barang' })?.visibleWhen).toEqual({ op: 'eq', field: 'jenis', value: 'y' });
    expect(parseFormDefinition(next).success).toBe(true);
  });

  it('menolak nilai kosong, bentrok, opsi tak ada, dan field bukan pilihan', () => {
    expect(() => updateOption(form(), 'status', 'a', { value: '' })).toThrow('kosong');
    expect(() => updateOption(form(), 'status', 'a', { value: 'b' })).toThrow('"b"');
    expect(() => updateOption(form(), 'status', 'zzz', { label: 'x' })).toThrow('"zzz"');
    expect(() => updateOption(form(), 'catatan', 'a', { label: 'x' })).toThrow('bukan field pilihan');
  });

  it('tidak mengubah form asal', () => {
    const before = structuredClone(form());
    const f = form();
    updateOption(f, 'status', 'a', { value: 'aktif', label: 'Aktif' });
    expect(f).toEqual(before);
  });
});
