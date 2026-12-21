import { describe, expect, it } from 'vitest';
import { parseFormDefinition, type FormDefinition } from '@form-builder/core';
import { dropTarget, insertTarget, resolveMove, zoneFor } from './target.js';

function form(): FormDefinition {
  const r = parseFormDefinition({
    schemaVersion: 1,
    title: 'T',
    fields: [
      { type: 'text', id: 'a', label: 'A' },
      { type: 'text', id: 'b', label: 'B' },
      { type: 'section', id: 's', label: 'S', children: [{ type: 'text', id: 'c', label: 'C' }, { type: 'text', id: 'd', label: 'D' }] },
      { type: 'text', id: 'e', label: 'E' },
      { type: 'repeater', id: 'r', label: 'R', columns: [{ type: 'text', id: 'k', label: 'K' }] },
    ],
  });
  if (!r.success) throw new Error(JSON.stringify(r.issues));
  return r.data;
}

describe('zoneFor', () => {
  it('field biasa: separuh atas = sebelum, separuh bawah = sesudah', () => {
    expect(zoneFor(10, 100, false)).toBe('before');
    expect(zoneFor(60, 100, false)).toBe('after');
  });
  it('section: tepi atas/bawah di luar, tengah = masuk', () => {
    expect(zoneFor(10, 100, true)).toBe('before');
    expect(zoneFor(50, 100, true)).toBe('into');
    expect(zoneFor(90, 100, true)).toBe('after');
  });
  it('tinggi nol (belum terukur) → sesudah', () => {
    expect(zoneFor(0, 0, true)).toBe('after');
  });
});

describe('dropTarget', () => {
  it('sebelum dan sesudah field tingkat-atas atau isi section', () => {
    expect(dropTarget(form(), 'b', 'before')).toEqual({ parent: undefined, index: 1 });
    expect(dropTarget(form(), 'b', 'after')).toEqual({ parent: undefined, index: 2 });
    expect(dropTarget(form(), 'd', 'after')).toEqual({ parent: 's', index: 2 });
  });
  it('masuk ke section; zona "masuk" pada field biasa jatuh ke sesudah', () => {
    expect(dropTarget(form(), 's', 'into')).toEqual({ parent: 's' });
    expect(dropTarget(form(), 'a', 'into')).toEqual({ parent: undefined, index: 1 });
  });
});

describe('resolveMove', () => {
  it('menyesuaikan indeks saat pindah ke bawah di daftar yang sama', () => {
    // a → sesudah b (indeks mentah 2) = posisi 1 setelah a diangkat
    expect(resolveMove(form(), 'a', { parent: undefined, index: 2 })).toEqual({ parent: undefined, index: 1 });
  });
  it('pindah ke atas tidak perlu penyesuaian', () => {
    expect(resolveMove(form(), 'b', { parent: undefined, index: 0 })).toEqual({ parent: undefined, index: 0 });
  });
  it('tanpa perubahan → null (sebelum dirinya, sesudah dirinya, atau ke akhir bila sudah paling akhir)', () => {
    expect(resolveMove(form(), 'b', { parent: undefined, index: 1 })).toBeNull();
    expect(resolveMove(form(), 'b', { parent: undefined, index: 2 })).toBeNull();
    expect(resolveMove(form(), 'r', { parent: undefined })).toBeNull();
    expect(resolveMove(form(), 'd', { parent: 's' })).toBeNull();
  });
  it('ke akhir daftar lain / ke dalam section', () => {
    expect(resolveMove(form(), 'a', { parent: undefined })).toEqual({ parent: undefined, index: 4 });
    expect(resolveMove(form(), 'a', { parent: 's' })).toEqual({ parent: 's', index: undefined });
  });
  it('menolak memasukkan section ke dirinya sendiri', () => {
    expect(resolveMove(form(), 's', { parent: 's' })).toBeNull();
  });
});

describe('insertTarget', () => {
  it('tanpa seleksi → akhir; field terpilih → sesudahnya; section → di dalamnya', () => {
    expect(insertTarget(form(), null, 'text')).toEqual({});
    expect(insertTarget(form(), 'a', 'text')).toEqual({ parent: undefined, index: 1 });
    expect(insertTarget(form(), 's', 'text')).toEqual({ parent: 's' });
    expect(insertTarget(form(), 'c', 'text')).toEqual({ parent: 's', index: 1 });
  });
  it('kolom terpilih: kolom baru setelahnya; section/tabel baru setelah tabelnya', () => {
    expect(insertTarget(form(), { id: 'k', parent: 'r' }, 'text')).toEqual({ parent: 'r', index: 1 });
    expect(insertTarget(form(), { id: 'k', parent: 'r' }, 'section')).toEqual({ parent: undefined, index: 5 });
  });
});
