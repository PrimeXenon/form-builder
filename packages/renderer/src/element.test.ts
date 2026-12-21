// @vitest-environment happy-dom
import { h } from 'preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { defineRenderer, type FbRendererElement } from './index.js';

const schema = {
  schemaVersion: 1,
  title: 'Pendaftaran',
  fields: [
    { type: 'text', id: 'nama', label: 'Nama', required: true },
    { type: 'select', id: 'status', label: 'Status', options: [{ value: 'menikah', label: 'Menikah' }, { value: 'lajang', label: 'Lajang' }] },
    { type: 'text', id: 'pasangan', label: 'Pasangan', visibleWhen: { op: 'eq', field: 'status', value: 'menikah' } },
    {
      type: 'repeater',
      id: 'barang',
      label: 'Barang',
      maxRows: 2,
      columns: [{ type: 'text', id: 'nama', label: 'Nama barang', required: true }],
    },
  ],
};

defineRenderer();

function mountEl(attrs: Record<string, string> = {}): FbRendererElement {
  const el = document.createElement('fb-renderer') as FbRendererElement;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
}
const q = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => el.shadowRoot!.querySelector<T>(sel);
const qa = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => [...el.shadowRoot!.querySelectorAll<T>(sel)];

function type(input: HTMLInputElement | HTMLSelectElement, value: string, event = 'input') {
  input.value = value;
  input.dispatchEvent(new Event(event, { bubbles: true }));
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('<fb-renderer>', () => {
  it('merender skema dari properti ke dalam shadow root', () => {
    const el = mountEl();
    el.schema = schema;
    expect(q(el, '.fb-title')?.textContent).toBe('Pendaftaran');
    expect(q(el, 'label[for="fb-nama"]')?.textContent).toContain('Nama');
    expect(q(el, '#fb-nama')).not.toBeNull();
  });

  it('merender skema dari atribut JSON', () => {
    const el = mountEl({ schema: JSON.stringify(schema) });
    expect(q(el, '.fb-title')?.textContent).toBe('Pendaftaran');
  });

  it('tidak menyentuh DOM halaman host', () => {
    const headBefore = document.head.innerHTML;
    const el = mountEl();
    el.schema = schema;
    expect(document.head.innerHTML).toBe(headBefore);
    expect(document.body.children).toHaveLength(1);
    // Seluruh UI ada di dalam shadow root, bukan di light DOM.
    expect(el.children).toHaveLength(0);
    expect(document.querySelector('#fb-nama')).toBeNull();
    expect(document.querySelector('.fb-form')).toBeNull();
  });

  it('dua instance tidak saling mengganggu', () => {
    const a = mountEl();
    const b = mountEl();
    a.schema = schema;
    b.schema = schema;
    type(q<HTMLInputElement>(a, '#fb-nama')!, 'Ani');
    expect(a.getValues()).toEqual({ nama: 'Ani' });
    expect(b.getValues()).toEqual({});
  });

  it('mengirim fb-change saat nilai berubah (event menembus shadow boundary)', () => {
    const el = mountEl();
    el.schema = schema;
    const events: any[] = [];
    document.body.addEventListener('fb-change', (e) => events.push((e as CustomEvent).detail));
    type(q<HTMLInputElement>(el, '#fb-nama')!, 'Budi');
    expect(events.at(-1).values).toEqual({ nama: 'Budi' });
  });

  it('submit tidak valid: fb-invalid, pesan error, aria-invalid', () => {
    const el = mountEl();
    el.schema = schema;
    let invalid: any;
    let submitted = false;
    el.addEventListener('fb-invalid', (e) => (invalid = (e as CustomEvent).detail));
    el.addEventListener('fb-submit', () => (submitted = true));
    q<HTMLButtonElement>(el, 'button[type="submit"]')!.click();
    expect(submitted).toBe(false);
    expect(invalid.errors).toEqual({ nama: 'Wajib diisi' });
    expect(q(el, '#fb-nama')?.getAttribute('aria-invalid')).toBe('true');
    expect(q(el, '#fb-nama-err')?.textContent).toBe('Wajib diisi');
  });

  it('error hilang langsung setelah diperbaiki, lalu submit berhasil', () => {
    const el = mountEl();
    el.schema = schema;
    let submitted: any;
    el.addEventListener('fb-submit', (e) => (submitted = (e as CustomEvent).detail));
    el.submit();
    type(q<HTMLInputElement>(el, '#fb-nama')!, 'Budi');
    expect(q(el, '#fb-nama-err')).toBeNull();
    el.submit();
    expect(submitted.values).toEqual({ nama: 'Budi' });
  });

  it('error tidak muncul sebelum submit/validate', () => {
    const el = mountEl();
    el.schema = schema;
    type(q<HTMLInputElement>(el, '#fb-nama')!, 'x');
    type(q<HTMLInputElement>(el, '#fb-nama')!, '');
    expect(q(el, '.fb-error')).toBeNull();
  });

  it('field kondisional muncul dan hilang, nilai tersembunyi tidak ikut', () => {
    const el = mountEl();
    el.schema = schema;
    expect(q(el, '#fb-pasangan')).toBeNull();
    type(q<HTMLSelectElement>(el, '#fb-status')!, 'menikah', 'change');
    expect(q(el, '#fb-pasangan')).not.toBeNull();
    type(q<HTMLInputElement>(el, '#fb-pasangan')!, 'Siti');
    expect(el.getValues()).toEqual({ status: 'menikah', pasangan: 'Siti' });
    type(q<HTMLSelectElement>(el, '#fb-status')!, 'lajang', 'change');
    expect(q(el, '#fb-pasangan')).toBeNull();
    expect(el.getValues()).toEqual({ status: 'lajang' });
  });

  it('repeater: tambah, isi, hapus baris, batas maxRows', () => {
    const el = mountEl();
    el.schema = schema;
    const add = () => qa<HTMLButtonElement>(el, '.fb-actions .fb-btn').find((b) => b.textContent === 'Tambah baris')!;
    expect(q(el, '.fb-empty')).not.toBeNull();
    add().click();
    add().click();
    expect(qa(el, 'tbody tr')).toHaveLength(2);
    expect(add().disabled).toBe(true);
    type(q<HTMLInputElement>(el, '#fb-barang\\.0\\.nama')!, 'Pensil');
    expect(el.getValues()).toEqual({ barang: [{ nama: 'Pensil' }, {}] });
    qa<HTMLButtonElement>(el, 'tbody .fb-btn-danger')[0]!.click();
    expect(qa(el, 'tbody tr')).toHaveLength(1);
    expect(add().disabled).toBe(false);
  });

  it('skema tidak valid menampilkan daftar masalah dan fb-schema-error', () => {
    const el = mountEl();
    let issues: any;
    el.addEventListener('fb-schema-error', (e) => (issues = (e as CustomEvent).detail.issues));
    el.schema = { schemaVersion: 1, title: 'x', fields: [{ type: 'text', id: 'a', label: 'A' }, { type: 'text', id: 'a', label: 'B' }] };
    expect(q(el, '.fb-schema-error')).not.toBeNull();
    expect(issues[0].message).toContain('"a"');
  });

  it('atribut schema bukan JSON → fb-schema-error', () => {
    const el = mountEl();
    let fired = false;
    el.addEventListener('fb-schema-error', () => (fired = true));
    el.setAttribute('schema', '{bukan json');
    expect(fired).toBe(true);
    expect(q(el, '.fb-schema-error')).not.toBeNull();
  });

  it('values awal dari properti, disabled, dan no-submit', () => {
    const el = mountEl({ 'no-submit': '' });
    el.schema = schema;
    el.values = { nama: 'Cici' };
    expect(q<HTMLInputElement>(el, '#fb-nama')!.value).toBe('Cici');
    expect(q(el, 'button[type="submit"]')).toBeNull();
    el.disabled = true;
    expect(q<HTMLInputElement>(el, '#fb-nama')!.disabled).toBe(true);
  });

  it('tipe field kustom: pesan tidak didukung, atau control kustom', () => {
    const custom = { schemaVersion: 1, title: 'x', fields: [{ type: 'x-rating', id: 'r', label: 'Rating' }] };
    const el = mountEl();
    el.schema = custom;
    expect(q(el, '.fb-unsupported')?.textContent).toContain('x-rating');
    el.customControls = {
      'x-rating': ({ id, onChange }) => h('button', { id, type: 'button', onClick: () => onChange(5) }, 'Bintang'),
    };
    expect(q(el, '#fb-r')?.textContent).toBe('Bintang');
    q<HTMLButtonElement>(el, '#fb-r')!.click();
    expect(el.getValues()).toEqual({ r: 5 });
  });
});
