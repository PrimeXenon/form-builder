// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { defineBuilder, type FbBuilderElement } from './index.js';

defineBuilder();

const withReference = {
  schemaVersion: 1,
  title: 'Form',
  fields: [
    { type: 'select', id: 'status', label: 'Status', options: [{ value: 'a', label: 'A' }] },
    { type: 'text', id: 'pasangan', label: 'Pasangan', visibleWhen: { op: 'eq', field: 'status', value: 'a' } },
    { type: 'section', id: 'bagian', label: 'Bagian', children: [] },
    { type: 'repeater', id: 'barang', label: 'Barang', columns: [{ type: 'text', id: 'nama', label: 'Nama' }, { type: 'number', id: 'qty', label: 'Qty', visibleWhen: { op: 'notEmpty', field: 'nama' } }] },
  ],
};

function mountEl(schema?: unknown): { el: FbBuilderElement; changes: any[]; selects: any[] } {
  const el = document.createElement('fb-builder') as FbBuilderElement;
  const changes: any[] = [];
  const selects: any[] = [];
  el.addEventListener('fb-change', (e) => changes.push((e as CustomEvent).detail));
  el.addEventListener('fb-select', (e) => selects.push((e as CustomEvent).detail));
  document.body.append(el);
  if (schema !== undefined) el.schema = schema;
  return { el, changes, selects };
}

const q = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => el.shadowRoot!.querySelector<T>(sel);
const qa = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => [...el.shadowRoot!.querySelectorAll<T>(sel)];
const palette = (el: HTMLElement, type: string) => q<HTMLButtonElement>(el, `.fbb-palette-item[data-type="${type}"]`)!;
const hit = (el: HTMLElement, label: string) => qa(el, '.fbb-hit').find((h) => h.getAttribute('aria-label') === `Pilih field ${label}`)!;
const type = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
/** State lokal panel (hook) dirender ulang secara asinkron. */
const flush = () => new Promise<void>((r) => setTimeout(r, 0));
const ids = (el: FbBuilderElement) => el.getSchema()!.fields.map((f) => f.id);
const button = (el: HTMLElement, text: string) => qa<HTMLButtonElement>(el, 'button').find((b) => b.textContent?.trim() === text)!;

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('<fb-builder>', () => {
  it('mulai dari form kosong dengan petunjuk dan pengaturan form', () => {
    const { el } = mountEl();
    expect(el.getSchema()).toMatchObject({ schemaVersion: 1, fields: [] });
    expect(q(el, '.fb-design-empty')?.textContent).toContain('Form masih kosong');
    expect(q<HTMLInputElement>(el, '#fbp-title')?.value).toBe('Form tanpa judul');
  });

  it('memuat skema dari properti dan dari atribut JSON', () => {
    const a = mountEl(withReference).el;
    expect(q(a, '.fb-title')?.textContent).toBe('Form');
    const b = document.createElement('fb-builder') as FbBuilderElement;
    b.setAttribute('schema', JSON.stringify(withReference));
    document.body.append(b);
    expect(b.getSchema()?.fields).toHaveLength(4);
  });

  it('tidak menyentuh DOM host', () => {
    const headBefore = document.head.innerHTML;
    const { el } = mountEl(withReference);
    expect(document.head.innerHTML).toBe(headBefore);
    expect(el.children).toHaveLength(0);
    expect(document.querySelector('.fbb')).toBeNull();
    expect(document.querySelector('.fb-form')).toBeNull();
  });

  it('klik palet menambah field, memilihnya, dan mengirim fb-change', () => {
    const { el, changes } = mountEl();
    palette(el, 'text').click();
    expect(ids(el)).toEqual(['teks_1']);
    expect(changes.at(-1)).toMatchObject({ valid: true, issues: [] });
    expect(changes.at(-1).schema.fields[0]).toMatchObject({ type: 'text', id: 'teks_1', label: 'Teks' });
    expect(q(el, '.fbb-node[data-selected="true"]')).not.toBeNull();
    expect(q<HTMLInputElement>(el, '#fbp-label')?.value).toBe('Teks');
  });

  it('field baru ditaruh setelah field yang terpilih; section terpilih menampung di dalamnya', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Status').click();
    palette(el, 'date').click();
    expect(ids(el)).toEqual(['status', 'tanggal_1', 'pasangan', 'bagian', 'barang']);
    hit(el, 'Bagian').click();
    palette(el, 'checkbox').click();
    const section = el.getSchema()!.fields.find((f) => f.id === 'bagian') as any;
    expect(section.children.map((c: any) => c.id)).toEqual(['centang_1']);
  });

  it('field bersyarat tetap tampil di kanvas (mode desain)', () => {
    const { el } = mountEl(withReference);
    expect(q(el, '#fb-pasangan')).not.toBeNull();
  });

  it('klik kanvas kosong membatalkan seleksi; klik toolbar tidak', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Status').click();
    expect(q(el, '.fbb-toolbar')).not.toBeNull();
    q<HTMLButtonElement>(el, '.fbb-toolbar [aria-label="Turun"]')!.click();
    expect(q(el, '.fbb-node[data-selected="true"]')).not.toBeNull();
    q(el, '.fbb-canvas')!.click();
    expect(q(el, '.fbb-node[data-selected="true"]')).toBeNull();
    expect(q<HTMLInputElement>(el, '#fbp-title')).not.toBeNull();
  });

  it('mengubah label lewat panel memperbarui kanvas dan skema', () => {
    const { el, changes } = mountEl(withReference);
    hit(el, 'Status').click();
    type(q<HTMLInputElement>(el, '#fbp-label')!, 'Status nikah');
    expect(q(el, 'label[for="fb-status"]')?.textContent).toContain('Status nikah');
    expect(changes.at(-1).schema.fields[0].label).toBe('Status nikah');
  });

  it('properti opsional dihapus dari JSON saat dikosongkan', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    type(q<HTMLInputElement>(el, '#fbp-placeholder')!, 'Contoh');
    expect((el.getSchema()!.fields[0] as any).placeholder).toBe('Contoh');
    type(q<HTMLInputElement>(el, '#fbp-placeholder')!, '');
    expect('placeholder' in el.getSchema()!.fields[0]!).toBe(false);
  });

  it('wajib diisi, min/max angka', () => {
    const { el } = mountEl();
    palette(el, 'number').click();
    q<HTMLInputElement>(el, '#fbp-required')!.click();
    type(q<HTMLInputElement>(el, '#fbp-min')!, '5');
    expect(el.getSchema()!.fields[0]).toMatchObject({ required: true, min: 5 });
    type(q<HTMLInputElement>(el, '#fbp-min')!, '');
    expect('min' in el.getSchema()!.fields[0]!).toBe(false);
  });

  it('mengganti id lewat panel memperbarui rujukan kondisi; id bentrok ditolak dengan pesan', async () => {
    const { el } = mountEl(withReference);
    hit(el, 'Status').click();
    type(q<HTMLInputElement>(el, '#fbp-id')!, 'pasangan');
    await flush();
    q<HTMLInputElement>(el, '#fbp-id')!.dispatchEvent(new Event('blur'));
    await flush();
    expect(q(el, '#fbp-id-err')?.textContent).toContain('"pasangan"');
    expect(q(el, '#fbp-id')?.getAttribute('aria-invalid')).toBe('true');
    expect(ids(el)[0]).toBe('status');

    type(q<HTMLInputElement>(el, '#fbp-id')!, 'kawin');
    await flush();
    q<HTMLInputElement>(el, '#fbp-id')!.dispatchEvent(new Event('blur'));
    await flush();
    expect(ids(el)[0]).toBe('kawin');
    expect((el.getSchema()!.fields[1] as any).visibleWhen.field).toBe('kawin');
    // seleksi mengikuti id baru
    expect(q<HTMLInputElement>(el, '#fbp-id')?.value).toBe('kawin');
  });

  it('Escape membatalkan perubahan id yang belum diterapkan', async () => {
    const { el } = mountEl(withReference);
    hit(el, 'Status').click();
    type(q<HTMLInputElement>(el, '#fbp-id')!, 'xyz');
    await flush();
    q<HTMLInputElement>(el, '#fbp-id')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flush();
    expect(q<HTMLInputElement>(el, '#fbp-id')!.value).toBe('status');
    expect(ids(el)[0]).toBe('status');
  });

  it('toolbar: naik, turun, gandakan', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Pasangan').click();
    q<HTMLButtonElement>(el, '.fbb-toolbar [aria-label="Naik"]')!.click();
    expect(ids(el)).toEqual(['pasangan', 'status', 'bagian', 'barang']);
    q<HTMLButtonElement>(el, '.fbb-toolbar [aria-label="Gandakan"]')!.click();
    expect(ids(el)).toEqual(['pasangan', 'pasangan_2', 'status', 'bagian', 'barang']);
    expect(q<HTMLInputElement>(el, '#fbp-id')?.value).toBe('pasangan_2');
  });

  it('menghapus field tanpa rujukan langsung; field yang dirujuk meminta konfirmasi', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Pasangan').click();
    q<HTMLButtonElement>(el, '.fbb-toolbar [aria-label="Hapus"]')!.click();
    expect(ids(el)).toEqual(['status', 'bagian', 'barang']);

    const b = mountEl({ ...withReference }).el;
    hit(b, 'Status').click();
    q<HTMLButtonElement>(b, '.fbb-toolbar [aria-label="Hapus"]')!.click();
    expect(ids(b)).toContain('status');
    expect(q(b, '.fbb-toolbar')?.textContent).toContain('Dirujuk kondisi 1 field');
    button(b, 'Batal').click();
    expect(ids(b)).toContain('status');
    q<HTMLButtonElement>(b, '.fbb-toolbar [aria-label="Hapus"]')!.click();
    q<HTMLButtonElement>(b, '.fbb-toolbar .fb-btn-danger')!.click();
    expect(ids(b)).toEqual(['pasangan', 'bagian', 'barang']);
    // kondisi yang merujuk ikut dibersihkan sehingga skema tetap valid
    expect((b.getSchema()!.fields[0] as any).visibleWhen).toBeUndefined();
  });

  it('tabel: tambah, pilih, ubah, dan hapus kolom lewat panel', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Barang').click();
    button(el, 'Tambah kolom').click();
    const table = () => el.getSchema()!.fields.find((f) => f.id === 'barang') as any;
    expect(table().columns.map((c: any) => c.id)).toEqual(['nama', 'qty', 'teks_1']);
    // kolom baru terpilih; panel menunjukkan asalnya
    expect(q(el, '.fbb-panel')?.textContent).toContain('Kolom dari tabel "Barang"');
    type(q<HTMLInputElement>(el, '#fbp-label')!, 'Catatan');
    expect(table().columns[2].label).toBe('Catatan');
    button(el, 'Kembali ke tabel').click();
    expect(q<HTMLInputElement>(el, '#fbp-id')?.value).toBe('barang');
    // hapus kolom
    qa<HTMLButtonElement>(el, '.fbb-cols [aria-label="Hapus"]')[2]!.click();
    expect(table().columns.map((c: any) => c.id)).toEqual(['nama', 'qty']);
  });

  it('kolom terakhir tabel tidak bisa dihapus', () => {
    const { el } = mountEl({ schemaVersion: 1, title: 'T', fields: [{ type: 'repeater', id: 'r', label: 'R', columns: [{ type: 'text', id: 'a', label: 'A' }] }] });
    hit(el, 'R').click();
    expect(q<HTMLButtonElement>(el, '.fbb-cols [aria-label="Hapus"]')!.disabled).toBe(true);
  });

  it('mengubah judul form di panel saat tidak ada seleksi', () => {
    const { el, changes } = mountEl();
    type(q<HTMLInputElement>(el, '#fbp-title')!, 'Pendaftaran');
    expect(el.getSchema()!.title).toBe('Pendaftaran');
    expect(changes.at(-1).schema.title).toBe('Pendaftaran');
  });

  it('skema yang belum valid dilaporkan lewat fb-change (valid: false) dan ditampilkan di panel', () => {
    const { el, changes } = mountEl();
    palette(el, 'text').click();
    type(q<HTMLInputElement>(el, '#fbp-pattern')!, '(');
    expect(changes.at(-1).valid).toBe(false);
    expect(changes.at(-1).issues.length).toBeGreaterThan(0);
    expect(q(el, '.fbb-issues')).not.toBeNull();
    type(q<HTMLInputElement>(el, '#fbp-pattern')!, '^[a-z]+$');
    expect(changes.at(-1).valid).toBe(true);
    expect(q(el, '.fbb-issues')).toBeNull();
  });

  it('skema masukan tidak valid: pesan error, fb-schema-error, dan tidak bisa diedit', () => {
    const el = document.createElement('fb-builder') as FbBuilderElement;
    let issues: any;
    el.addEventListener('fb-schema-error', (e) => (issues = (e as CustomEvent).detail.issues));
    document.body.append(el);
    el.schema = { schemaVersion: 1, title: 'x', fields: [{ type: 'foo', id: 'a', label: 'A' }] };
    expect(q(el, '.fb-schema-error')).not.toBeNull();
    expect(issues.length).toBeGreaterThan(0);
    expect(el.getSchema()).toBeUndefined();
    expect(q(el, '.fbb-palette')).toBeNull();
  });

  it('atribut schema bukan JSON → fb-schema-error', () => {
    const el = document.createElement('fb-builder') as FbBuilderElement;
    let fired = false;
    el.addEventListener('fb-schema-error', () => (fired = true));
    document.body.append(el);
    el.setAttribute('schema', '{rusak');
    expect(fired).toBe(true);
  });

  it('menyetel ulang skema tidak memicu fb-change (hanya edit pengguna yang memicu)', () => {
    const { el, changes } = mountEl();
    el.schema = withReference;
    expect(changes).toHaveLength(0);
  });

  it('fb-select dikirim saat seleksi berubah', () => {
    const { el, selects } = mountEl(withReference);
    hit(el, 'Status').click();
    expect(selects.at(-1)).toEqual({ address: 'status' });
    q(el, '.fbb-canvas')!.click();
    expect(selects.at(-1)).toEqual({ address: null });
  });

  it('keluaran builder bisa langsung dirender oleh renderer (skema valid)', async () => {
    const { parseFormDefinition } = await import('@form-builder/core');
    const { el } = mountEl();
    palette(el, 'text').click();
    palette(el, 'section').click();
    palette(el, 'select').click();
    expect(parseFormDefinition(el.getSchema()).success).toBe(true);
  });
});
