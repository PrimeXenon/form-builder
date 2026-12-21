// @vitest-environment happy-dom
import { render } from 'preact';
import { describe, expect, it } from 'vitest';
import { parseFormDefinition } from '@form-builder/core';
import { FormView } from './FormView.js';

/**
 * Renderer (edit) dan print (readOnly) memakai FormView yang sama.
 * Tes ini menjaga agar kerangka tata letaknya tetap identik: urutan dan
 * struktur elemen `fb-*`, di luar bagian internal kontrol.
 */
/** Perbedaan yang disengaja: label→span, tombol aksi, dan teks sr-only. */
const CONTROL_INTERNALS = new Set(['fb-input', 'fb-select', 'fb-textarea', 'fb-static', 'fb-box', 'fb-btn', 'fb-btn-danger', 'fb-actions', 'fb-sr-only']);

function skeleton(root: Element): string[] {
  return [...root.querySelectorAll('[class*="fb-"]')].map((el) => {
    const classes = [...el.classList].filter((c) => c.startsWith('fb-') && !CONTROL_INTERNALS.has(c));
    // Mode print memakai <span> sebagai label (tidak ada input untuk dituju); selebihnya identik.
    const tag = el.tagName.toLowerCase() === 'label' && el.classList.contains('fb-label') ? 'span' : el.tagName.toLowerCase();
    return `${tag}.${classes.join('.')}[${el.getAttribute('data-type') ?? ''}]`;
  }).filter((s) => !s.startsWith('input.') && !s.startsWith('select.') && !s.startsWith('textarea.') && !/^(div|span|button)\.\[/.test(s));
}

const parsed = parseFormDefinition({
  schemaVersion: 1,
  title: 'Form',
  description: 'Deskripsi',
  fields: [
    {
      type: 'section',
      id: 's',
      label: 'Bagian',
      children: [
        { type: 'text', id: 'nama', label: 'Nama', required: true, description: 'Nama lengkap' },
        { type: 'number', id: 'umur', label: 'Umur' },
        { type: 'date', id: 'lahir', label: 'Lahir' },
        { type: 'select', id: 'status', label: 'Status', options: [{ value: 'a', label: 'A' }] },
        { type: 'select', id: 'hobi', label: 'Hobi', multiple: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
        { type: 'checkbox', id: 'setuju', label: 'Setuju' },
      ],
    },
    {
      type: 'repeater',
      id: 'barang',
      label: 'Barang',
      columns: [{ type: 'text', id: 'nama', label: 'Nama' }, { type: 'number', id: 'qty', label: 'Qty', required: true }],
    },
  ],
});
if (!parsed.success) throw new Error(JSON.stringify(parsed.issues));
const form = parsed.data;

function draw(readOnly: boolean, values: Record<string, unknown>) {
  const el = document.createElement('div');
  render(<FormView form={form} values={values} readOnly={readOnly} />, el);
  return el;
}

describe('kesamaan tata letak renderer dan print', () => {
  const filled = { nama: 'Budi', umur: 3, lahir: '2000-01-01', status: 'a', hobi: ['a'], setuju: true, barang: [{ nama: 'x', qty: 1 }, { nama: 'y', qty: 2 }] };

  it('kerangka sama untuk form kosong', () => {
    expect(skeleton(draw(true, {}))).toEqual(skeleton(draw(false, {})));
  });

  it('kerangka sama untuk form terisi', () => {
    expect(skeleton(draw(true, filled))).toEqual(skeleton(draw(false, filled)));
  });

  it('kerangka tidak kosong (tes ini benar-benar membandingkan sesuatu)', () => {
    expect(skeleton(draw(false, filled)).length).toBeGreaterThan(20);
  });

  it('teks label, judul, dan deskripsi identik', () => {
    const texts = (root: Element) =>
      [...root.querySelectorAll('.fb-title, .fb-description, .fb-section-title, .fb-label, .fb-desc, th')].map((e) => e.textContent?.replace(/\s+/g, ' ').trim());
    // Kolom aksi pada tabel hanya ada di mode edit.
    expect(texts(draw(true, filled))).toEqual(texts(draw(false, filled)).filter((t) => t !== 'Aksi'));
  });
});
