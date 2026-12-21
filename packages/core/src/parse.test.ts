import { describe, expect, it } from 'vitest';
import { parseFormDefinition } from './parse.js';

const base = { schemaVersion: 1, title: 'Form' };

describe('parseFormDefinition', () => {
  it('menerima skema valid dengan semua tipe field', () => {
    const result = parseFormDefinition({
      ...base,
      fields: [
        {
          type: 'section',
          id: 'data_diri',
          label: 'Data Diri',
          children: [
            { type: 'text', id: 'nama', label: 'Nama', required: true, minLength: 2, pattern: '^[A-Za-z ]+$' },
            { type: 'number', id: 'umur', label: 'Umur', integer: true, min: 0, max: 150 },
            { type: 'date', id: 'lahir', label: 'Tanggal lahir', max: '2026-12-31' },
            { type: 'select', id: 'gender', label: 'Gender', options: [{ value: 'l', label: 'L' }, { value: 'p', label: 'P' }] },
            { type: 'checkbox', id: 'setuju', label: 'Setuju', visibleWhen: { op: 'gte', field: 'umur', value: 17 } },
          ],
        },
        {
          type: 'repeater',
          id: 'barang',
          label: 'Barang',
          columns: [
            { type: 'text', id: 'nama', label: 'Nama' },
            { type: 'number', id: 'qty', label: 'Qty', visibleWhen: { op: 'notEmpty', field: 'nama' } },
          ],
        },
        { type: 'x-signature', id: 'ttd', label: 'Tanda tangan', props: { width: 300 } },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('menolak non-objek', () => {
    expect(parseFormDefinition(null).success).toBe(false);
    expect(parseFormDefinition('x').success).toBe(false);
  });

  it('menolak schemaVersion yang hilang atau tidak didukung', () => {
    const a = parseFormDefinition({ title: 'x', fields: [] });
    expect(a.success === false && a.issues[0]?.path).toBe('schemaVersion');
    const b = parseFormDefinition({ schemaVersion: 99, title: 'x', fields: [] });
    expect(b.success === false && b.issues[0]?.message).toContain('99');
  });

  it('menolak tipe field yang tidak dikenal (tanpa awalan x-)', () => {
    expect(parseFormDefinition({ ...base, fields: [{ type: 'foo', id: 'a', label: 'A' }] }).success).toBe(false);
  });

  it('menolak id tidak valid', () => {
    expect(parseFormDefinition({ ...base, fields: [{ type: 'text', id: '1abc', label: 'A' }] }).success).toBe(false);
  });

  it('menolak id ganda, termasuk di dalam section', () => {
    const r = parseFormDefinition({
      ...base,
      fields: [
        { type: 'text', id: 'a', label: 'A' },
        { type: 'section', id: 's', label: 'S', children: [{ type: 'text', id: 'a', label: 'A2' }] },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.issues[0]?.path).toBe('fields.1.children.0.id');
  });

  it('menolak kondisi yang merujuk field tak ada', () => {
    const r = parseFormDefinition({
      ...base,
      fields: [{ type: 'text', id: 'a', label: 'A', visibleWhen: { op: 'eq', field: 'zzz', value: 1 } }],
    });
    expect(r.success).toBe(false);
  });

  it('kondisi kolom repeater boleh merujuk kolom sebaris dan field root', () => {
    const r = parseFormDefinition({
      ...base,
      fields: [
        { type: 'checkbox', id: 'pakai', label: 'Pakai' },
        {
          type: 'repeater',
          id: 'rows',
          label: 'Rows',
          columns: [
            { type: 'text', id: 'a', label: 'A' },
            { type: 'text', id: 'b', label: 'B', visibleWhen: { op: 'and', conditions: [{ op: 'notEmpty', field: 'a' }, { op: 'eq', field: 'pakai', value: true }] } },
          ],
        },
      ],
    });
    expect(r.success).toBe(true);
  });

  it('menolak opsi ganda, regex rusak, dan rentang terbalik', () => {
    const opts = parseFormDefinition({
      ...base,
      fields: [{ type: 'select', id: 's', label: 'S', options: [{ value: 'a', label: 'A' }, { value: 'a', label: 'B' }] }],
    });
    const regex = parseFormDefinition({ ...base, fields: [{ type: 'text', id: 't', label: 'T', pattern: '(' }] });
    const range = parseFormDefinition({ ...base, fields: [{ type: 'number', id: 'n', label: 'N', min: 5, max: 1 }] });
    expect([opts.success, regex.success, range.success]).toEqual([false, false, false]);
  });

  it('menolak repeater tanpa kolom', () => {
    expect(parseFormDefinition({ ...base, fields: [{ type: 'repeater', id: 'r', label: 'R', columns: [] }] }).success).toBe(false);
  });
});
