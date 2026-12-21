// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseFormDefinition } from '@form-builder/core';
import { defineBuilder, type FbBuilderElement } from './index.js';

defineBuilder();

const base = () => ({
  schemaVersion: 1,
  title: 'Form',
  fields: [
    { type: 'text', id: 'a', label: 'A' },
    { type: 'text', id: 'b', label: 'B' },
    { type: 'section', id: 's', label: 'S', children: [{ type: 'text', id: 'c', label: 'C' }] },
  ],
});

function mountEl(schema?: unknown) {
  const el = document.createElement('fb-builder') as FbBuilderElement;
  const changes: any[] = [];
  el.addEventListener('fb-change', (e) => changes.push((e as CustomEvent).detail));
  document.body.append(el);
  if (schema !== undefined) el.schema = schema;
  return { el, changes };
}

const q = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => (el.shadowRoot ?? el).querySelector<T>(sel);
const qa = <T extends Element = HTMLElement>(el: HTMLElement, sel: string) => [...(el.shadowRoot ?? el).querySelectorAll<T>(sel)];
const palette = (el: HTMLElement, type: string) => q<HTMLButtonElement>(el, `.fbb-palette-item[data-type="${type}"]`)!;
const hit = (el: HTMLElement, label: string) => qa(el, '.fbb-hit').find((h) => h.getAttribute('aria-label') === `Pilih field ${label}`)!;
const btn = (el: HTMLElement, text: string) => qa<HTMLButtonElement>(el, 'button').find((b) => b.textContent?.trim() === text)!;
const type = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const flush = () => new Promise<void>((r) => setTimeout(r, 0));
const ids = (el: FbBuilderElement, parent?: string) => {
  const list = parent ? (el.getSchema()!.fields.find((f) => f.id === parent) as any).children : el.getSchema()!.fields;
  return list.map((f: any) => f.id);
};
const field = (el: FbBuilderElement, id: string) => el.getSchema()!.fields.find((f) => f.id === id) as any;

beforeEach(() => {
  document.body.innerHTML = '';
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('undo / redo', () => {
  it('tombol nonaktif di awal; undo mengembalikan, redo mengulang, dan keduanya mengirim fb-change', () => {
    const { el, changes } = mountEl();
    expect(btn(el, 'Urungkan').disabled).toBe(true);
    expect(btn(el, 'Ulangi').disabled).toBe(true);

    palette(el, 'text').click();
    expect(ids(el)).toEqual(['teks_1']);
    expect(btn(el, 'Urungkan').disabled).toBe(false);

    btn(el, 'Urungkan').click();
    expect(ids(el)).toEqual([]);
    expect(changes.at(-1).schema.fields).toEqual([]);
    expect(btn(el, 'Ulangi').disabled).toBe(false);

    btn(el, 'Ulangi').click();
    expect(ids(el)).toEqual(['teks_1']);
    expect(changes.at(-1).schema.fields).toHaveLength(1);
  });

  it('ketikan beruntun pada properti yang sama menjadi satu langkah undo', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    for (const v of ['A', 'AB', 'ABC']) type(q<HTMLInputElement>(el, '#fbp-label')!, v);
    expect(field(el, 'teks_1').label).toBe('ABC');
    btn(el, 'Urungkan').click();
    expect(field(el, 'teks_1').label).toBe('Teks'); // sebelum diketik
    btn(el, 'Urungkan').click();
    expect(ids(el)).toEqual([]); // langkah berikutnya: penambahan field
  });

  it('properti atau field berbeda tidak digabung', () => {
    const { el } = mountEl(base());
    hit(el, 'A').click();
    type(q<HTMLInputElement>(el, '#fbp-label')!, 'A1');
    type(q<HTMLInputElement>(el, '#fbp-placeholder')!, 'p');
    hit(el, 'B').click();
    type(q<HTMLInputElement>(el, '#fbp-label')!, 'B1');
    btn(el, 'Urungkan').click();
    expect(field(el, 'b').label).toBe('B');
    expect(field(el, 'a').label).toBe('A1');
    btn(el, 'Urungkan').click();
    expect('placeholder' in field(el, 'a')).toBe(false);
    btn(el, 'Urungkan').click();
    expect(field(el, 'a').label).toBe('A');
  });

  it('mengedit lagi setelah pindah seleksi tidak digabung dengan edit sebelumnya', () => {
    const { el } = mountEl(base());
    hit(el, 'A').click();
    type(q<HTMLInputElement>(el, '#fbp-label')!, 'A1');
    hit(el, 'B').click();
    hit(el, 'A1').click(); // labelnya sudah berubah
    type(q<HTMLInputElement>(el, '#fbp-label')!, 'A2');
    btn(el, 'Urungkan').click();
    expect(field(el, 'a').label).toBe('A1');
  });

  it('edit baru setelah undo menghapus riwayat redo', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    btn(el, 'Urungkan').click();
    expect(btn(el, 'Ulangi').disabled).toBe(false);
    palette(el, 'number').click();
    expect(btn(el, 'Ulangi').disabled).toBe(true);
  });

  it('seleksi dipertahankan bila field masih ada, dilepas bila hilang', () => {
    const { el } = mountEl(base());
    hit(el, 'A').click();
    palette(el, 'date').click(); // field baru terpilih
    expect(q<HTMLInputElement>(el, '#fbp-id')?.value).toBe('tanggal_1');
    btn(el, 'Urungkan').click();
    expect(q<HTMLInputElement>(el, '#fbp-id')).toBeNull(); // tanggal_1 hilang → panel form
    expect(q<HTMLInputElement>(el, '#fbp-title')).not.toBeNull();
    // seleksi lain tetap
    hit(el, 'B').click();
    type(q<HTMLInputElement>(el, '#fbp-label')!, 'B1');
    btn(el, 'Urungkan').click();
    expect(q<HTMLInputElement>(el, '#fbp-id')?.value).toBe('b');
  });

  it('memuat skema baru menyetel ulang riwayat', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    el.schema = base();
    expect(btn(el, 'Urungkan').disabled).toBe(true);
  });

  it('metode undo() dan redo() pada elemen', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    el.undo();
    expect(ids(el)).toEqual([]);
    el.redo();
    expect(ids(el)).toEqual(['teks_1']);
  });

  it('Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y di luar kolom isian', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    const press = (target: Element, init: KeyboardEventInit) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
    press(q(el, '.fbb-canvas')!, { key: 'z', ctrlKey: true });
    expect(ids(el)).toEqual([]);
    press(q(el, '.fbb-canvas')!, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(ids(el)).toEqual(['teks_1']);
    press(q(el, '.fbb-canvas')!, { key: 'z', metaKey: true });
    expect(ids(el)).toEqual([]);
    press(q(el, '.fbb-canvas')!, { key: 'y', ctrlKey: true });
    expect(ids(el)).toEqual(['teks_1']);
  });

  it('Ctrl+Z di dalam kolom isian dibiarkan untuk browser', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    const ev = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true });
    q(el, '#fbp-label')!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(ids(el)).toEqual(['teks_1']);
  });
});

describe('mode pratinjau', () => {
  it('menampilkan form interaktif dari renderer dan menyembunyikan palet serta panel', () => {
    const { el } = mountEl({ ...base(), fields: [{ type: 'text', id: 'nama', label: 'Nama', required: true }] });
    btn(el, 'Pratinjau').click();
    expect(q(el, '.fbb-palette')).toBeNull();
    expect(q(el, '.fbb-panel')).toBeNull();
    expect(q(el, '#fb-nama')).not.toBeNull();
    expect(q(el, '.fbb-hit')).toBeNull(); // tidak ada lapisan seleksi
    expect(btn(el, 'Urungkan').disabled).toBe(true);
  });

  it('validasi bekerja: kirim kosong menampilkan error, isi lalu kirim menampilkan catatan', async () => {
    const { el } = mountEl({ ...base(), fields: [{ type: 'text', id: 'nama', label: 'Nama', required: true }] });
    btn(el, 'Pratinjau').click();
    btn(el, 'Kirim').click();
    expect(q(el, '#fb-nama-err')?.textContent).toBe('Wajib diisi');
    type(q<HTMLInputElement>(el, '#fb-nama')!, 'Budi');
    btn(el, 'Kirim').click();
    await flush(); // catatan memakai state hook
    expect(q(el, '[role="status"]')?.textContent).toContain('Form valid');
  });

  it('kondisi bekerja di pratinjau (field bersyarat tersembunyi sampai terpenuhi)', () => {
    const { el } = mountEl({
      ...base(),
      fields: [
        { type: 'checkbox', id: 'lanjut', label: 'Lanjut' },
        { type: 'text', id: 'detail', label: 'Detail', visibleWhen: { op: 'eq', field: 'lanjut', value: true } },
      ],
    });
    btn(el, 'Pratinjau').click();
    expect(q(el, '#fb-detail')).toBeNull();
    q<HTMLInputElement>(el, '#fb-lanjut')!.click();
    expect(q(el, '#fb-detail')).not.toBeNull();
  });

  it('kembali ke Edit menampilkan palet lagi dan seleksi sudah dilepas', () => {
    const { el } = mountEl(base());
    hit(el, 'A').click();
    btn(el, 'Pratinjau').click();
    btn(el, 'Edit').click();
    expect(q(el, '.fbb-palette')).not.toBeNull();
    expect(q(el, '.fbb-node[data-selected="true"]')).toBeNull();
  });

  it('skema yang belum valid dilaporkan di pratinjau, bukan membuatnya error', () => {
    const { el } = mountEl();
    palette(el, 'text').click();
    type(q<HTMLInputElement>(el, '#fbp-pattern')!, '(');
    btn(el, 'Pratinjau').click();
    expect(q(el, '.fb-schema-error')).not.toBeNull();
  });
});

describe('dialog JSON', () => {
  const open = (el: HTMLElement) => btn(el, 'JSON').click();
  const area = (el: HTMLElement) => q<HTMLTextAreaElement>(el, '.fbb-json')!;

  it('menampilkan skema saat ini sebagai JSON', () => {
    const { el } = mountEl(base());
    open(el);
    expect(q(el, '[role="dialog"]')).not.toBeNull();
    expect(JSON.parse(area(el).value)).toEqual(el.getSchema());
  });

  it('Terapkan JSON valid: memuat skema, menutup dialog, mengirim fb-change, dan bisa di-undo', async () => {
    const { el, changes } = mountEl(base());
    open(el);
    const next = { ...base(), title: 'Judul Baru', fields: [{ type: 'date', id: 'tgl', label: 'Tanggal' }] };
    type(area(el), JSON.stringify(next));
    await flush();
    btn(el, 'Terapkan').click();
    await flush();
    expect(q(el, '[role="dialog"]')).toBeNull();
    expect(el.getSchema()!.title).toBe('Judul Baru');
    expect(ids(el)).toEqual(['tgl']);
    expect(changes.at(-1).valid).toBe(true);
    btn(el, 'Urungkan').click();
    expect(ids(el)).toEqual(['a', 'b', 's']);
  });

  it('JSON yang rusak: pesan error, dialog tetap terbuka, skema tidak berubah', async () => {
    const { el } = mountEl(base());
    open(el);
    type(area(el), '{rusak');
    await flush();
    btn(el, 'Terapkan').click();
    await flush();
    expect(q(el, '[role="dialog"] [role="alert"]')?.textContent).toContain('JSON tidak valid');
    expect(q(el, '[role="dialog"]')).not.toBeNull();
    expect(ids(el)).toEqual(['a', 'b', 's']);
  });

  it('skema tidak valid: daftar masalah ditampilkan dan skema tidak berubah', async () => {
    const { el } = mountEl(base());
    open(el);
    type(area(el), JSON.stringify({ schemaVersion: 1, title: 'x', fields: [{ type: 'text', id: 'a', label: 'A' }, { type: 'text', id: 'a', label: 'B' }] }));
    await flush();
    btn(el, 'Terapkan').click();
    await flush();
    expect(q(el, '[role="dialog"] [role="alert"]')?.textContent).toContain('"a"');
    expect(ids(el)).toEqual(['a', 'b', 's']);
  });

  it('versi skema yang tidak didukung ditolak dengan pesan', async () => {
    const { el } = mountEl(base());
    open(el);
    type(area(el), JSON.stringify({ schemaVersion: 99, title: 'x', fields: [] }));
    await flush();
    btn(el, 'Terapkan').click();
    await flush();
    expect(q(el, '[role="dialog"] [role="alert"]')?.textContent).toContain('99');
  });

  it('Escape dan tombol Tutup menutup dialog tanpa mengubah skema', () => {
    const { el } = mountEl(base());
    open(el);
    q(el, '[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q(el, '[role="dialog"]')).toBeNull();
    open(el);
    btn(el, 'Tutup').click();
    expect(q(el, '[role="dialog"]')).toBeNull();
    expect(btn(el, 'Urungkan').disabled).toBe(true);
  });

  it('Salin menaruh isi kotak teks ke clipboard dan menandai "Tersalin"', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { el } = mountEl(base());
    open(el);
    btn(el, 'Salin').click();
    await flush();
    expect(writeText).toHaveBeenCalledWith(area(el).value);
    expect(btn(el, 'Tersalin')).toBeDefined();
  });

  it('Unduh membuat berkas .json bernama sesuai judul dari isi kotak teks', () => {
    let clicked: HTMLAnchorElement | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked = this;
    });
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), 'blob:x'));
    URL.revokeObjectURL = vi.fn();
    const { el } = mountEl({ ...base(), title: 'Formulir Pendaftaran Anggota' });
    open(el);
    btn(el, 'Unduh').click();
    expect(clicked?.download).toBe('formulir_pendaftaran_anggota.json');
    expect(blobs[0]?.type).toBe('application/json');
  });

  it('nama berkas cadangan bila judul kosong', () => {
    let clicked: HTMLAnchorElement | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked = this;
    });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const { el } = mountEl({ ...base(), title: '' });
    open(el);
    btn(el, 'Unduh').click();
    expect(clicked?.download).toBe('form.json');
  });

  it('hasil impor selalu skema yang valid', async () => {
    const { el } = mountEl();
    open(el);
    type(area(el), JSON.stringify(base()));
    await flush();
    btn(el, 'Terapkan').click();
    await flush();
    expect(parseFormDefinition(el.getSchema()).success).toBe(true);
  });
});

describe('drag and drop', () => {
  const rect = (el: Element, top = 0, height = 100) => {
    (el as HTMLElement).getBoundingClientRect = () =>
      ({ top, height, bottom: top + height, left: 0, right: 100, width: 100, x: 0, y: top, toJSON() {} }) as DOMRect;
  };
  const fire = (target: Element, name: string, init: MouseEventInit = {}) => {
    const ev = new MouseEvent(name, { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(ev);
    return ev;
  };
  /** Seret dari `source` lalu jatuhkan di `target` pada ketinggian `y` (kotak target setinggi 100). */
  const dragTo = (source: Element, target: Element, y: number) => {
    rect(target);
    fire(source, 'dragstart');
    const over = fire(target, 'dragover', { clientY: y });
    if (over.defaultPrevented) fire(target, 'drop', { clientY: y });
    fire(source, 'dragend');
    return over.defaultPrevented;
  };

  it('palet dan lapisan seleksi bisa diseret', () => {
    const { el } = mountEl(base());
    expect(palette(el, 'text').getAttribute('draggable')).toBe('true');
    expect(hit(el, 'A').getAttribute('draggable')).toBe('true');
  });

  it('seret dari palet ke separuh bawah field: disisipkan sesudahnya dan terpilih', () => {
    const { el, changes } = mountEl(base());
    expect(dragTo(palette(el, 'number'), hit(el, 'A'), 80)).toBe(true);
    expect(ids(el)).toEqual(['a', 'angka_1', 'b', 's']);
    expect(q<HTMLInputElement>(el, '#fbp-id')?.value).toBe('angka_1');
    expect(changes.at(-1).schema.fields[1].id).toBe('angka_1');
  });

  it('separuh atas: disisipkan sebelumnya', () => {
    const { el } = mountEl(base());
    dragTo(palette(el, 'date'), hit(el, 'B'), 10);
    expect(ids(el)).toEqual(['a', 'tanggal_1', 'b', 's']);
  });

  it('penanda drop muncul saat melayang dan hilang setelah selesai', () => {
    const { el } = mountEl(base());
    rect(hit(el, 'A'));
    fire(palette(el, 'text'), 'dragstart');
    fire(hit(el, 'A'), 'dragover', { clientY: 10 });
    expect(hit(el, 'A').parentElement!.dataset.drop).toBe('before');
    fire(hit(el, 'A'), 'dragover', { clientY: 90 });
    expect(hit(el, 'A').parentElement!.dataset.drop).toBe('after');
    fire(palette(el, 'text'), 'dragend');
    expect(qa(el, '[data-drop]')).toHaveLength(0);
  });

  it('memindahkan field yang ada: ke atas dan ke bawah (indeks disesuaikan)', () => {
    const { el } = mountEl(base());
    dragTo(hit(el, 'B'), hit(el, 'A'), 10);
    expect(ids(el)).toEqual(['b', 'a', 's']);
    dragTo(hit(el, 'B'), hit(el, 'A'), 90); // B sesudah A
    expect(ids(el)).toEqual(['a', 'b', 's']);
  });

  it('zona tengah section memasukkan ke dalamnya; zona atas menaruh sebelum section', () => {
    const { el } = mountEl(base());
    dragTo(palette(el, 'date'), hit(el, 'S'), 50);
    expect(ids(el, 's')).toEqual(['c', 'tanggal_1']);
    dragTo(palette(el, 'number'), hit(el, 'S'), 10);
    expect(ids(el)).toEqual(['a', 'b', 'angka_1', 's']);
  });

  it('memindahkan field ke dalam dan keluar section', () => {
    const { el } = mountEl(base());
    dragTo(hit(el, 'A'), hit(el, 'S'), 50);
    expect(ids(el)).toEqual(['b', 's']);
    expect(ids(el, 's')).toEqual(['c', 'a']);
    dragTo(hit(el, 'C'), hit(el, 'B'), 10);
    expect(ids(el)).toEqual(['c', 'b', 's']);
  });

  it('menolak: section ke dalam dirinya sendiri atau turunannya, dan field ke posisi yang sama', () => {
    const { el } = mountEl(base());
    expect(dragTo(hit(el, 'S'), hit(el, 'S'), 50)).toBe(false);
    expect(dragTo(hit(el, 'S'), hit(el, 'C'), 10)).toBe(false);
    expect(dragTo(hit(el, 'A'), hit(el, 'A'), 10)).toBe(false);
    expect(dragTo(hit(el, 'A'), hit(el, 'B'), 10)).toBe(false); // sudah tepat di sebelum B
    expect(ids(el)).toEqual(['a', 'b', 's']);
    expect(btn(el, 'Urungkan').disabled).toBe(true);
  });

  it('jatuh di luar field mana pun menambahkan di akhir form', () => {
    const { el } = mountEl(base());
    const canvas = q(el, '.fbb-canvas')!;
    fire(palette(el, 'checkbox'), 'dragstart');
    const over = fire(canvas, 'dragover');
    expect(over.defaultPrevented).toBe(true);
    expect(q<HTMLElement>(el, '.fbb-paper')!.dataset.drop).toBe('end');
    fire(canvas, 'drop');
    expect(ids(el)).toEqual(['a', 'b', 's', 'centang_1']);
    expect(qa(el, '[data-drop]')).toHaveLength(0);
  });

  it('memindahkan ke akhir; field yang sudah paling akhir tidak menghasilkan perubahan', () => {
    const { el } = mountEl(base());
    const canvas = q(el, '.fbb-canvas')!;
    fire(hit(el, 'A'), 'dragstart');
    fire(canvas, 'drop');
    expect(ids(el)).toEqual(['b', 's', 'a']);
    fire(hit(el, 'A'), 'dragstart');
    expect(fire(canvas, 'dragover').defaultPrevented).toBe(false);
  });

  it('form kosong: jatuhkan dari palet langsung ke kanvas', () => {
    const { el } = mountEl();
    const canvas = q(el, '.fbb-canvas')!;
    fire(palette(el, 'text'), 'dragstart');
    fire(canvas, 'dragover');
    fire(canvas, 'drop');
    expect(ids(el)).toEqual(['teks_1']);
  });

  it('seretan dari luar (berkas/teks) atau tanpa dragstart diabaikan', () => {
    const { el } = mountEl(base());
    const canvas = q(el, '.fbb-canvas')!;
    // tanpa dragstart
    expect(fire(canvas, 'dragover').defaultPrevented).toBe(false);
    // dragstart lama masih tersisa, lalu seretan berkas dari luar
    fire(palette(el, 'text'), 'dragstart');
    const outside = new MouseEvent('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(outside, 'dataTransfer', { value: { types: ['Files'] } });
    canvas.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
    const drop = new MouseEvent('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'] } });
    canvas.dispatchEvent(drop);
    expect(ids(el)).toEqual(['a', 'b', 's']);
  });

  it('hasil drop bisa di-undo dan skema tetap valid', () => {
    const { el } = mountEl(base());
    dragTo(hit(el, 'B'), hit(el, 'A'), 10);
    expect(ids(el)).toEqual(['b', 'a', 's']);
    expect(parseFormDefinition(el.getSchema()).success).toBe(true);
    btn(el, 'Urungkan').click();
    expect(ids(el)).toEqual(['a', 'b', 's']);
  });

  it('memindahkan field yang punya kondisi tetap menghasilkan skema valid', () => {
    const { el } = mountEl({
      ...base(),
      fields: [
        { type: 'text', id: 'a', label: 'A' },
        { type: 'text', id: 'b', label: 'B', visibleWhen: { op: 'notEmpty', field: 'a' } },
        { type: 'section', id: 's', label: 'S', children: [] },
      ],
    });
    dragTo(hit(el, 'A'), hit(el, 'S'), 50);
    expect(parseFormDefinition(el.getSchema()).success).toBe(true);
  });
});
