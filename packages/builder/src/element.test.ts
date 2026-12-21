// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { parseFormDefinition } from '@form-builder/core';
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

/** Cari di shadow root bila `el` adalah host; selain itu cari di dalam `el` sendiri. */
const scope = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;
const q = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => scope(el).querySelector<T>(sel);
const qa = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => [...scope(el).querySelectorAll<T>(sel)];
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
    // Kertas ikut tertulis di skema form baru (tampil di JSON), bukan hanya bawaan yang tak terlihat.
    expect(el.getSchema()!.page).toEqual({ paper: 'A4', orientation: 'portrait', marginMm: 15 });
    expect(parseFormDefinition(el.getSchema()).success).toBe(true);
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

const change = (sel: HTMLSelectElement, value: string) => {
  sel.value = value;
  sel.dispatchEvent(new Event('change', { bubbles: true }));
};
const byLabel = <T extends Element = HTMLElement>(el: HTMLElement, label: string) => qa<T>(el, `[aria-label="${label}"]`);
const field = (el: FbBuilderElement, id: string) => el.getSchema()!.fields.find((f) => f.id === id) as any;

describe('editor opsi', () => {
  it('menampilkan opsi bawaan; mengubah label ikut mengubah nilai selama masih mengikuti label', () => {
    const { el } = mountEl();
    palette(el, 'select').click();
    expect(byLabel<HTMLInputElement>(el, 'Label opsi 1')[0]!.value).toBe('Opsi 1');
    type(byLabel<HTMLInputElement>(el, 'Label opsi 1')[0]!, 'Ya');
    expect(field(el, 'pilihan_1').options[0]).toEqual({ value: 'ya', label: 'Ya' });
    // label yang sama pada opsi lain → nilai diberi akhiran agar unik
    type(byLabel<HTMLInputElement>(el, 'Label opsi 2')[0]!, 'Ya');
    expect(field(el, 'pilihan_1').options[1]).toEqual({ value: 'ya_2', label: 'Ya' });
    expect(parseFormDefinition(el.getSchema()).success).toBe(true);
  });

  it('nilai yang sudah diubah manual tidak lagi mengikuti label', async () => {
    const { el } = mountEl();
    palette(el, 'select').click();
    type(q<HTMLInputElement>(el, '#fbp-optval-0')!, 'kustom');
    await flush();
    q<HTMLInputElement>(el, '#fbp-optval-0')!.dispatchEvent(new Event('blur'));
    await flush();
    expect(field(el, 'pilihan_1').options[0].value).toBe('kustom');
    type(byLabel<HTMLInputElement>(el, 'Label opsi 1')[0]!, 'Baru');
    expect(field(el, 'pilihan_1').options[0]).toEqual({ value: 'kustom', label: 'Baru' });
  });

  it('nilai opsi bentrok atau kosong ditolak dengan pesan', async () => {
    const { el } = mountEl();
    palette(el, 'select').click();
    type(q<HTMLInputElement>(el, '#fbp-optval-0')!, 'opsi_2');
    await flush();
    q<HTMLInputElement>(el, '#fbp-optval-0')!.dispatchEvent(new Event('blur'));
    await flush();
    expect(q(el, '#fbp-optval-0-err')?.textContent).toContain('"opsi_2"');
    expect(field(el, 'pilihan_1').options[0].value).toBe('opsi_1');
    type(q<HTMLInputElement>(el, '#fbp-optval-0')!, '');
    await flush();
    q<HTMLInputElement>(el, '#fbp-optval-0')!.dispatchEvent(new Event('blur'));
    await flush();
    expect(q(el, '#fbp-optval-0-err')?.textContent).toContain('kosong');
  });

  it('mengganti nilai opsi memperbarui kondisi yang membandingkannya', async () => {
    const { el } = mountEl(withReference);
    hit(el, 'Status').click();
    type(q<HTMLInputElement>(el, '#fbp-optval-0')!, 'aktif');
    await flush();
    q<HTMLInputElement>(el, '#fbp-optval-0')!.dispatchEvent(new Event('blur'));
    await flush();
    expect(field(el, 'pasangan').visibleWhen).toEqual({ op: 'eq', field: 'status', value: 'aktif' });
  });

  it('tambah, urutkan, dan hapus opsi; opsi terakhir tidak bisa dihapus', () => {
    const { el } = mountEl();
    palette(el, 'select').click();
    button(el, 'Tambah opsi').click();
    expect(field(el, 'pilihan_1').options.map((o: any) => o.value)).toEqual(['opsi_1', 'opsi_2', 'opsi_3']);
    byLabel<HTMLButtonElement>(el, 'Turun')
      .filter((b) => b.closest('.fbb-option'))[0]!
      .click();
    expect(field(el, 'pilihan_1').options.map((o: any) => o.value)).toEqual(['opsi_2', 'opsi_1', 'opsi_3']);
    qa<HTMLButtonElement>(el, '.fbb-option [aria-label="Hapus"]')[0]!.click();
    qa<HTMLButtonElement>(el, '.fbb-option [aria-label="Hapus"]')[0]!.click();
    expect(field(el, 'pilihan_1').options).toHaveLength(1);
    expect(qa<HTMLButtonElement>(el, '.fbb-option [aria-label="Hapus"]')[0]!.disabled).toBe(true);
  });

  it('kolom tabel bertipe pilihan juga punya editor opsi', () => {
    const { el } = mountEl({ schemaVersion: 1, title: 'T', fields: [{ type: 'repeater', id: 'r', label: 'R', columns: [{ type: 'select', id: 'k', label: 'K', options: [{ value: 'a', label: 'A' }] }] }] });
    hit(el, 'R').click();
    button(el, 'K').click();
    expect(byLabel(el, 'Label opsi 1')).toHaveLength(1);
  });
});

describe('editor kondisi', () => {
  const conds = (el: HTMLElement) => qa(el, '.fbb-cond');

  it('menampilkan kondisi yang ada sebagai aturan yang bisa diedit', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Pasangan').click();
    const visible = conds(el)[0]!;
    expect((visible.querySelector('[aria-label="Field"]') as HTMLSelectElement).value).toBe('status');
    const op = visible.querySelector('[aria-label="Operator"]') as HTMLSelectElement;
    expect(op.selectedOptions[0]?.textContent).toBe('adalah');
    expect((visible.querySelector('[aria-label="Nilai"]') as HTMLSelectElement).value).toBe('a');
  });

  it('field tanpa kondisi: "Selalu tampil"; menambah kondisi membuat aturan bawaan', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Status').click();
    expect(conds(el)[0]!.textContent).toContain('Selalu tampil');
    // Status tidak boleh merujuk dirinya: kandidat pertama adalah field lain
    button(conds(el)[0]!, 'Tambah kondisi').click();
    const rule = field(el, 'status').visibleWhen;
    expect(rule.field).toBe('pasangan');
    expect(rule.op).toBe('eq');
  });

  it('mengubah field, operator, dan nilai', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Pasangan').click();
    const visible = () => conds(el)[0]!;
    // ganti operator → in (memunculkan daftar centang)
    change(visible().querySelector('[aria-label="Operator"]') as HTMLSelectElement, 'in');
    expect(field(el, 'pasangan').visibleWhen).toEqual({ op: 'in', field: 'status', values: ['a'] });
    expect(visible().querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
    // ganti operator → empty (nilai hilang)
    change(visible().querySelector('[aria-label="Operator"]') as HTMLSelectElement, 'empty');
    expect(field(el, 'pasangan').visibleWhen).toEqual({ op: 'empty', field: 'status' });
    expect(visible().querySelector('[aria-label="Nilai"]')).toBeNull();
  });

  it('operator menyesuaikan tipe field yang dirujuk (angka vs teks vs checkbox)', () => {
    const { el } = mountEl({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'number', id: 'umur', label: 'Umur' },
        { type: 'text', id: 'nama', label: 'Nama' },
        { type: 'checkbox', id: 'setuju', label: 'Setuju' },
        { type: 'text', id: 'target', label: 'Target' },
      ],
    });
    hit(el, 'Target').click();
    button(conds(el)[0]!, 'Tambah kondisi').click();
    const sel = () => conds(el)[0]!.querySelector('[aria-label="Field"]') as HTMLSelectElement;
    const ops = () => [...(conds(el)[0]!.querySelector('[aria-label="Operator"]') as HTMLSelectElement).options].map((o) => o.textContent);
    change(sel(), 'umur');
    expect(ops()).toContain('lebih dari');
    expect(field(el, 'target').visibleWhen).toEqual({ op: 'eq', field: 'umur', value: 0 });
    change(sel(), 'nama');
    expect(ops()).toContain('mengandung');
    expect(ops()).not.toContain('lebih dari');
    change(sel(), 'setuju');
    expect(ops()).toEqual(['dicentang', 'tidak dicentang']);
    expect(field(el, 'target').visibleWhen).toEqual({ op: 'eq', field: 'setuju', value: true });
    expect(conds(el)[0]!.querySelector('[aria-label="Nilai"]')).toBeNull();
  });

  it('dua aturan memunculkan pilihan semua/salah satu; menghapus aturan menyederhanakan skema', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Pasangan').click();
    button(conds(el)[0]!, 'Tambah kondisi').click();
    expect(field(el, 'pasangan').visibleWhen).toMatchObject({ op: 'and', conditions: [{ field: 'status' }, { field: 'status' }] });
    // aturan baru memakai kandidat pertama sebagai bawaan
    change(conds(el)[0]!.querySelector('[aria-label="Syarat yang harus dipenuhi"]') as HTMLSelectElement, 'or');
    expect(field(el, 'pasangan').visibleWhen.op).toBe('or');
    byLabel<HTMLButtonElement>(conds(el)[0]!, 'Hapus syarat')[1]!.click();
    expect(field(el, 'pasangan').visibleWhen).toEqual({ op: 'eq', field: 'status', value: 'a' });
    byLabel<HTMLButtonElement>(conds(el)[0]!, 'Hapus syarat')[0]!.click();
    expect('visibleWhen' in field(el, 'pasangan')).toBe(false);
  });

  it('wajib diisi jika: editor terpisah; section tidak punya', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Pasangan').click();
    expect(conds(el)).toHaveLength(2);
    button(conds(el)[1]!, 'Tambah kondisi').click();
    expect(field(el, 'pasangan').requiredWhen).toBeDefined();
    hit(el, 'Bagian').click();
    expect(conds(el)).toHaveLength(1);
  });

  it('tanpa kandidat, tombol tambah dinonaktifkan', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    expect(button(conds(el)[0]!, 'Tambah kondisi').disabled).toBe(true);
  });

  it('kondisi bersarang/not tidak bisa diedit dan hanya bisa dihapus', () => {
    const { el } = mountEl({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'text', id: 'a', label: 'A' },
        { type: 'text', id: 'b', label: 'B', visibleWhen: { op: 'not', condition: { op: 'empty', field: 'a' } } },
      ],
    });
    hit(el, 'B').click();
    expect(conds(el)[0]!.textContent).toContain('belum bisa diedit');
    expect(conds(el)[0]!.querySelector('[aria-label="Field"]')).toBeNull();
    button(conds(el)[0]!, 'Hapus kondisi').click();
    expect('visibleWhen' in field(el, 'b')).toBe(false);
  });

  it('kondisi pada kolom tabel menawarkan kolom saudara', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Barang').click();
    button(el, 'Qty').click();
    const ref = conds(el)[0]!.querySelector('[aria-label="Field"]') as HTMLSelectElement;
    expect(ref.value).toBe('nama');
    expect([...ref.options].map((o) => o.value)).toEqual(expect.arrayContaining(['nama', 'status', 'pasangan']));
  });

  it('nilai yang sudah tidak ada di opsi ditandai, bukan diam-diam diganti', () => {
    const { el } = mountEl({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'select', id: 's', label: 'S', options: [{ value: 'a', label: 'A' }] },
        { type: 'text', id: 't', label: 'T', visibleWhen: { op: 'eq', field: 's', value: 'hilang' } },
      ],
    });
    hit(el, 'T').click();
    const value = conds(el)[0]!.querySelector('[aria-label="Nilai"]') as HTMLSelectElement;
    expect(value.value).toBe('hilang');
    expect(value.selectedOptions[0]?.textContent).toBe('hilang (tidak ada)');
    expect(field(el, 't').visibleWhen.value).toBe('hilang');
  });
});


describe('<fb-builder> kertas dan zoom', () => {
  const sheet = (el: HTMLElement) => q<HTMLElement>(el, '.fbb-paper')!;
  const choose = (sel: HTMLSelectElement, value: string) => {
    sel.value = value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const zoomBtn = (el: HTMLElement, label: string) => q<HTMLButtonElement>(el, `button[aria-label="${label}"]`)!;

  it('kanvas berupa lembar A4 (mm) bila skema tidak menyebut kertas', () => {
    const { el } = mountEl(withReference);
    expect(sheet(el).classList.contains('fb-sheet')).toBe(true);
    expect(sheet(el).style.width).toBe('210mm');
    expect(sheet(el).style.minHeight).toBe('297mm');
    expect(sheet(el).style.padding).toBe('15mm');
  });

  it('daftar kertas di panel berisi ukuran dalam mm', () => {
    const { el } = mountEl(withReference);
    const options = [...q<HTMLSelectElement>(el, '#fbp-paper')!.options].map((o) => o.textContent);
    expect(options).toContain('A4 — 210 × 297 mm');
    expect(options).toContain('F4 — 215 × 330 mm');
    expect(options).toContain('Letter — 215,9 × 279,4 mm');
    expect(q<HTMLSelectElement>(el, '#fbp-paper')!.value).toBe('A4');
  });

  it('memilih kertas mengubah lembar dan menyimpan `page` di skema yang valid', () => {
    const { el, changes } = mountEl(withReference);
    choose(q<HTMLSelectElement>(el, '#fbp-paper')!, 'A5');
    expect(sheet(el).style.width).toBe('148mm');
    expect(sheet(el).style.minHeight).toBe('210mm');
    expect(el.getSchema()!.page).toEqual({ paper: 'A5', orientation: 'portrait', marginMm: 15 });
    expect(changes.at(-1)).toMatchObject({ valid: true });

    choose(q<HTMLSelectElement>(el, '#fbp-orientation')!, 'landscape');
    expect(sheet(el).style.width).toBe('210mm');
    expect(sheet(el).style.minHeight).toBe('148mm');
    expect(q(el, '.fb-zoombar-paper')!.textContent).toContain('A5 · 210 × 148 mm');
  });

  it('kertas di skema yang tidak dikenal tampil sebagai A4 dan skema tidak diubah sampai pengguna mengubah pengaturan', () => {
    const { el, changes } = mountEl({ ...withReference, page: { paper: 'A0', marginMm: 10 } });
    expect(sheet(el).style.width).toBe('210mm');
    expect(q<HTMLSelectElement>(el, '#fbp-paper')!.value).toBe('A4');
    expect(q(el, '.fb-zoombar-paper')!.textContent).toContain('A4 · 210 × 297 mm');
    expect(el.getSchema()!.page).toEqual({ paper: 'A0', marginMm: 10 });
    expect(changes).toHaveLength(0);
    type(q<HTMLInputElement>(el, '#fbp-margin')!, '20');
    expect(el.getSchema()!.page).toEqual({ paper: 'A4', orientation: 'portrait', marginMm: 20 });
  });

  it('margin dalam mm; nilai di luar rentang dijepit sehingga skema tetap valid', () => {
    const { el } = mountEl(withReference);
    type(q<HTMLInputElement>(el, '#fbp-margin')!, '25');
    expect(sheet(el).style.padding).toBe('25mm');
    type(q<HTMLInputElement>(el, '#fbp-margin')!, '80');
    expect(el.getSchema()!.page!.marginMm).toBe(50);
    expect(parseFormDefinition(el.getSchema()).success).toBe(true);
  });

  it('pengaturan kertas bisa di-undo', () => {
    const { el } = mountEl(withReference);
    choose(q<HTMLSelectElement>(el, '#fbp-paper')!, 'A3');
    expect(sheet(el).style.width).toBe('297mm');
    el.undo();
    expect(el.getSchema()!.page).toBeUndefined();
    expect(sheet(el).style.width).toBe('210mm');
  });

  it('memuat skema yang sudah berisi `page`', () => {
    const { el } = mountEl({ ...withReference, page: { paper: 'Legal', orientation: 'portrait', marginMm: 10 } });
    expect(sheet(el).style.width).toBe('215.9mm');
    expect(q<HTMLSelectElement>(el, '#fbp-paper')!.value).toBe('Legal');
    expect(q<HTMLInputElement>(el, '#fbp-margin')!.value).toBe('10');
  });

  it('zoom: perbesar/perkecil mengubah skala lembar, bukan skema, dan tidak mencatat undo', () => {
    const { el, changes } = mountEl(withReference);
    const before = changes.length;
    zoomBtn(el, 'Perkecil').click(); // dari "pas lebar" (100% di environment tanpa tata letak) → 75%
    expect(sheet(el).style.zoom).toBe('0.75');
    zoomBtn(el, 'Perbesar').click();
    zoomBtn(el, 'Perbesar').click();
    expect(sheet(el).style.zoom).toBe('1.25');
    expect(changes).toHaveLength(before);
    expect(el.getSchema()!.page).toBeUndefined();
  });

  it('klik toolbar zoom tidak membatalkan seleksi field', () => {
    const { el } = mountEl(withReference);
    hit(el, 'Status').click();
    expect(q(el, '.fbb-node[data-selected="true"]')).not.toBeNull();
    zoomBtn(el, 'Perbesar').click();
    expect(q(el, '.fbb-node[data-selected="true"]')).not.toBeNull();
    q(el, '.fb-sheet')!.click();
    expect(q(el, '.fbb-node[data-selected="true"]')).toBeNull();
  });

  it('zoom bertahan saat pindah ke pratinjau, dan pratinjau memakai kertas yang sama', () => {
    const { el } = mountEl({ ...withReference, page: { paper: 'A5', orientation: 'portrait', marginMm: 15 } });
    zoomBtn(el, 'Perbesar').click(); // → 125%
    button(el, 'Pratinjau').click();
    const preview = q<HTMLElement>(el, '.fbb-preview .fb-sheet')!;
    expect(preview.style.width).toBe('148mm');
    expect(preview.style.zoom).toBe('1.25');
    // zoom yang diubah di pratinjau kembali ke builder
    zoomBtn(el, 'Perbesar').click();
    button(el, 'Edit').click();
    expect(sheet(el).style.zoom).toBe('1.5');
  });
});
