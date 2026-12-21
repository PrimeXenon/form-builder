import { describe, expect, it } from 'vitest';
import { parseFormDefinition } from './parse.js';
import { createDefaultRegistry } from './registry.js';
import type { FormDefinition } from './schema.js';
import { validateValues } from './validate.js';

function form(fields: unknown[]): FormDefinition {
  const r = parseFormDefinition({ schemaVersion: 1, title: 'T', fields });
  if (!r.success) throw new Error(JSON.stringify(r.issues));
  return r.data;
}

describe('validateValues: tipe dasar', () => {
  it('required pada nilai kosong', () => {
    const f = form([{ type: 'text', id: 'nama', label: 'Nama', required: true }]);
    expect(validateValues(f, {}).errors).toEqual({ nama: 'Wajib diisi' });
    expect(validateValues(f, { nama: '' }).valid).toBe(false);
    expect(validateValues(f, { nama: 'Budi' }).valid).toBe(true);
  });

  it('field opsional kosong tidak divalidasi lebih lanjut', () => {
    const f = form([{ type: 'text', id: 'a', label: 'A', minLength: 5 }]);
    expect(validateValues(f, {}).valid).toBe(true);
    expect(validateValues(f, { a: 'abc' }).errors.a).toBe('Minimal 5 karakter');
  });

  it('text: tipe, panjang, pattern', () => {
    const f = form([{ type: 'text', id: 'a', label: 'A', maxLength: 3, pattern: '^[a-z]+$' }]);
    expect(validateValues(f, { a: 5 }).errors.a).toBe('Harus berupa teks');
    expect(validateValues(f, { a: 'abcd' }).errors.a).toBe('Maksimal 3 karakter');
    expect(validateValues(f, { a: 'A1' }).errors.a).toBe('Format tidak sesuai');
  });

  it('number: 0 valid, NaN dan string ditolak, integer, min/max', () => {
    const f = form([{ type: 'number', id: 'n', label: 'N', required: true, integer: true, min: 0, max: 10 }]);
    expect(validateValues(f, { n: 0 }).valid).toBe(true);
    expect(validateValues(f, { n: '5' }).errors.n).toBe('Harus berupa angka');
    expect(validateValues(f, { n: NaN }).errors.n).toBe('Harus berupa angka');
    expect(validateValues(f, { n: 1.5 }).errors.n).toBe('Harus berupa bilangan bulat');
    expect(validateValues(f, { n: -1 }).errors.n).toBe('Minimal 0');
    expect(validateValues(f, { n: 11 }).errors.n).toBe('Maksimal 10');
  });

  it('date: format, tanggal tak ada, rentang', () => {
    const f = form([{ type: 'date', id: 'd', label: 'D', min: '2026-01-01', max: '2026-12-31' }]);
    expect(validateValues(f, { d: '2026-06-15' }).valid).toBe(true);
    expect(validateValues(f, { d: '15/06/2026' }).errors.d).toContain('tidak valid');
    expect(validateValues(f, { d: '2026-02-30' }).errors.d).toContain('tidak valid');
    expect(validateValues(f, { d: '2025-12-31' }).errors.d).toBe('Tanggal paling awal 2026-01-01');
    expect(validateValues(f, { d: '2027-01-01' }).errors.d).toBe('Tanggal paling akhir 2026-12-31');
  });

  it('select tunggal dan multiple', () => {
    const f = form([
      { type: 'select', id: 's', label: 'S', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
      { type: 'select', id: 'm', label: 'M', multiple: true, required: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
    ]);
    expect(validateValues(f, { s: 'a', m: ['a', 'b'] }).valid).toBe(true);
    expect(validateValues(f, { s: 'z', m: ['a'] }).errors.s).toBe('Pilihan tidak valid');
    expect(validateValues(f, { m: ['z'] }).errors.m).toBe('Pilihan tidak valid');
    expect(validateValues(f, { m: [] }).errors.m).toBe('Wajib diisi');
    expect(validateValues(f, { m: 'a' }).errors.m).toBe('Harus berupa daftar');
  });

  it('checkbox required berarti harus dicentang', () => {
    const f = form([{ type: 'checkbox', id: 'c', label: 'C', required: true }]);
    expect(validateValues(f, { c: false }).errors.c).toBe('Wajib dicentang');
    expect(validateValues(f, { c: true }).valid).toBe(true);
  });
});

describe('validateValues: kondisi', () => {
  const f = form([
    { type: 'select', id: 'status', label: 'Status', options: [{ value: 'menikah', label: 'Menikah' }, { value: 'lajang', label: 'Lajang' }] },
    { type: 'text', id: 'pasangan', label: 'Pasangan', visibleWhen: { op: 'eq', field: 'status', value: 'menikah' }, required: true },
    { type: 'text', id: 'alasan', label: 'Alasan', requiredWhen: { op: 'eq', field: 'status', value: 'lajang' } },
  ]);

  it('field tersembunyi tidak divalidasi dan dibuang dari nilai', () => {
    const r = validateValues(f, { status: 'lajang', pasangan: 'X', alasan: 'y' });
    expect(r.valid).toBe(true);
    expect(r.values).toEqual({ status: 'lajang', alasan: 'y' });
  });

  it('field terlihat tetap wajib', () => {
    expect(validateValues(f, { status: 'menikah' }).errors).toEqual({ pasangan: 'Wajib diisi' });
  });

  it('requiredWhen menjadikan field wajib hanya saat kondisi terpenuhi', () => {
    expect(validateValues(f, { status: 'lajang' }).errors).toEqual({ alasan: 'Wajib diisi' });
    expect(validateValues(f, { status: 'menikah', pasangan: 'X' }).valid).toBe(true);
  });

  it('section tersembunyi menyembunyikan semua anaknya', () => {
    const g = form([
      { type: 'checkbox', id: 'lanjut', label: 'Lanjut' },
      {
        type: 'section',
        id: 'detail',
        label: 'Detail',
        visibleWhen: { op: 'eq', field: 'lanjut', value: true },
        children: [{ type: 'text', id: 'isi', label: 'Isi', required: true }],
      },
    ]);
    expect(validateValues(g, { lanjut: false }).valid).toBe(true);
    expect(validateValues(g, { lanjut: true }).errors).toEqual({ isi: 'Wajib diisi' });
  });
});

describe('validateValues: repeater', () => {
  const f = form([
    {
      type: 'repeater',
      id: 'barang',
      label: 'Barang',
      minRows: 1,
      maxRows: 2,
      columns: [
        { type: 'text', id: 'nama', label: 'Nama', required: true },
        { type: 'number', id: 'qty', label: 'Qty', min: 1 },
        { type: 'text', id: 'catatan', label: 'Catatan', visibleWhen: { op: 'gt', field: 'qty', value: 5 } },
      ],
    },
  ]);

  it('error memakai path barang.<index>.<kolom>', () => {
    const r = validateValues(f, { barang: [{ nama: 'A', qty: 1 }, { nama: '', qty: 0 }] });
    expect(r.errors).toEqual({ 'barang.1.nama': 'Wajib diisi', 'barang.1.qty': 'Minimal 1' });
  });

  it('minRows dan maxRows', () => {
    expect(validateValues(f, { barang: [] }).errors.barang).toBe('Minimal 1 baris');
    expect(validateValues(f, {}).errors.barang).toBe('Minimal 1 baris');
    const rows = [{ nama: 'a' }, { nama: 'b' }, { nama: 'c' }];
    expect(validateValues(f, { barang: rows }).errors.barang).toBe('Maksimal 2 baris');
  });

  it('kolom tersembunyi per baris dibuang dari hasil', () => {
    const r = validateValues(f, { barang: [{ nama: 'A', qty: 1, catatan: 'x' }, { nama: 'B', qty: 9, catatan: 'y' }] });
    expect(r.valid).toBe(true);
    expect(r.values.barang).toEqual([{ nama: 'A', qty: 1 }, { nama: 'B', qty: 9, catatan: 'y' }]);
  });

  it('menolak nilai bukan array dan baris bukan objek', () => {
    expect(validateValues(f, { barang: 'x' }).errors.barang).toBe('Harus berupa daftar');
    expect(validateValues(f, { barang: [5] }).errors['barang.0']).toBe('Baris tidak valid');
  });
});

describe('registry kustom', () => {
  const f = form([{ type: 'x-npwp', id: 'npwp', label: 'NPWP', required: true }]);

  it('tipe tanpa definisi: hanya cek required', () => {
    expect(validateValues(f, {}).errors.npwp).toBe('Wajib diisi');
    expect(validateValues(f, { npwp: 'apa saja' }).valid).toBe(true);
  });

  it('tipe kustom dapat didaftarkan', () => {
    const registry = createDefaultRegistry();
    registry.register({ type: 'x-npwp', validate: (v) => (/^\d{15,16}$/.test(String(v)) ? undefined : 'NPWP tidak valid') });
    expect(validateValues(f, { npwp: '123' }, { registry }).errors.npwp).toBe('NPWP tidak valid');
    expect(validateValues(f, { npwp: '123456789012345' }, { registry }).valid).toBe(true);
  });
});
