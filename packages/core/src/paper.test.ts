import { describe, expect, it } from 'vitest';
import { DEFAULT_PAGE, PAPER_SIZES, findPaper, pageSize } from './paper.js';
import { parseFormDefinition } from './parse.js';

const base = { schemaVersion: 1, title: 'Form', fields: [] };

describe('pageSize', () => {
  it('tanpa argumen memakai A4 portrait dengan margin 15 mm', () => {
    expect(pageSize()).toEqual({ width: 210, height: 297, margin: 15 });
    expect(DEFAULT_PAGE.paper).toBe('A4');
  });

  it('landscape menukar lebar dan tinggi', () => {
    expect(pageSize({ paper: 'A5', orientation: 'landscape', marginMm: 10 })).toEqual({ width: 210, height: 148, margin: 10 });
  });

  it('kertas yang tidak ada di daftar jatuh ke A4 (juga bila landscape)', () => {
    expect(pageSize({ paper: 'A0' })).toEqual({ width: 210, height: 297, margin: 15 });
    expect(pageSize({ paper: '', orientation: 'landscape', marginMm: 5 })).toEqual({ width: 297, height: 210, margin: 5 });
    expect(findPaper('A0').id).toBe('A4');
    expect(findPaper(undefined).id).toBe('A4');
    expect(findPaper('F4').id).toBe('F4');
  });

  it('daftar kertas memuat ukuran mm yang benar (termasuk F4 dan Letter)', () => {
    const size = (id: string) => PAPER_SIZES.find((p) => p.id === id);
    expect(size('F4')).toMatchObject({ widthMm: 215, heightMm: 330 });
    expect(size('Letter')).toMatchObject({ widthMm: 215.9, heightMm: 279.4 });
    expect(new Set(PAPER_SIZES.map((p) => p.id)).size).toBe(PAPER_SIZES.length);
  });
});

describe('skema: page', () => {
  it('opsional; skema lama tanpa page tetap valid', () => {
    expect(parseFormDefinition(base).success).toBe(true);
  });

  it('menerima kertas, orientasi, dan margin', () => {
    const r = parseFormDefinition({ ...base, page: { paper: 'F4', orientation: 'landscape', marginMm: 20 } });
    expect(r.success && r.data.page).toEqual({ paper: 'F4', orientation: 'landscape', marginMm: 20 });
  });

  it('kertas tak dikenal tidak menolak skema (dan tidak ditulis ulang); dipakai A4 saat tampil', () => {
    const r = parseFormDefinition({ ...base, page: { paper: 'A0', marginMm: 10 } });
    expect(r.success && r.data.page).toEqual({ paper: 'A0', marginMm: 10 });
  });

  it('menolak orientasi salah, margin di luar rentang, dan page tanpa paper', () => {
    expect(parseFormDefinition({ ...base, page: { paper: 'A4', orientation: 'miring' } }).success).toBe(false);
    expect(parseFormDefinition({ ...base, page: { paper: 'A4', marginMm: -1 } }).success).toBe(false);
    expect(parseFormDefinition({ ...base, page: { paper: 'A4', marginMm: 51 } }).success).toBe(false);
    expect(parseFormDefinition({ ...base, page: {} }).success).toBe(false);
  });
});
