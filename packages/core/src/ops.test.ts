import { describe, expect, it } from 'vitest';
import {
  FormOpError,
  addField,
  canMoveField,
  createField,
  duplicateField,
  findField,
  findReferences,
  locateField,
  moveField,
  removeField,
  renameField,
  shiftField,
  updateField,
  type FieldType,
} from './ops.js';
import { parseFormDefinition } from './parse.js';
import type { FormDefinition } from './schema.js';

/** Setiap hasil operasi harus tetap skema yang valid (id unik, kondisi tidak menggantung). */
function valid(raw: unknown): FormDefinition {
  const r = parseFormDefinition(raw);
  if (!r.success) throw new Error(JSON.stringify(r.issues, null, 2));
  return r.data;
}

const ids = (form: FormDefinition) => form.fields.map((f) => f.id);

function base(): FormDefinition {
  return valid({
    schemaVersion: 1,
    title: 'T',
    fields: [
      { type: 'select', id: 'status', label: 'Status', options: [{ value: 'a', label: 'A' }] },
      {
        type: 'section',
        id: 'detail',
        label: 'Detail',
        children: [
          { type: 'text', id: 'pasangan', label: 'Pasangan', visibleWhen: { op: 'eq', field: 'status', value: 'a' } },
          { type: 'number', id: 'umur', label: 'Umur' },
        ],
      },
      { type: 'text', id: 'catatan', label: 'Catatan', requiredWhen: { op: 'and', conditions: [{ op: 'notEmpty', field: 'umur' }, { op: 'eq', field: 'status', value: 'a' }] } },
      {
        type: 'repeater',
        id: 'barang',
        label: 'Barang',
        columns: [
          { type: 'text', id: 'nama', label: 'Nama' },
          { type: 'number', id: 'qty', label: 'Qty', visibleWhen: { op: 'notEmpty', field: 'nama' } },
          { type: 'text', id: 'ket', label: 'Ket', visibleWhen: { op: 'eq', field: 'status', value: 'a' } },
        ],
      },
    ],
  });
}

describe('createField', () => {
  const types: FieldType[] = ['text', 'number', 'date', 'select', 'checkbox', 'repeater', 'section'];

  it.each(types)('membuat %s yang valid dan bisa ditambahkan', (type) => {
    const form = base();
    const field = createField(type, form);
    valid(addField(form, field));
  });

  it('id unik walau dibuat berulang', () => {
    let form = base();
    for (let i = 0; i < 3; i++) form = addField(form, createField('text', form));
    expect(ids(form)).toEqual(expect.arrayContaining(['teks_1', 'teks_2', 'teks_3']));
    valid(form);
  });

  it('menghindari id yang sudah dipakai kolom repeater', () => {
    const form = valid({
      schemaVersion: 1,
      title: 'T',
      fields: [{ type: 'repeater', id: 'r', label: 'R', columns: [{ type: 'text', id: 'teks_1', label: 'K' }] }],
    });
    expect(createField('text', form).id).toBe('teks_2');
  });
});

describe('addField', () => {
  it('menambah di akhir, di indeks tertentu, dan ke dalam section', () => {
    let form = base();
    form = addField(form, createField('date', form));
    expect(form.fields.at(-1)?.id).toBe('tanggal_1');
    form = addField(form, createField('checkbox', form), { index: 0 });
    expect(form.fields[0]?.id).toBe('centang_1');
    form = addField(form, createField('text', form), { parent: 'detail', index: 1 });
    expect(locateField(form, 'teks_1')).toMatchObject({ parent: 'detail', index: 1 });
    valid(form);
  });

  it('menambah kolom ke repeater, tetapi menolak section dan repeater di dalamnya', () => {
    const form = base();
    const next = addField(form, createField('date', form), { parent: 'barang' });
    expect(locateField(next, { id: 'tanggal_1', parent: 'barang' }).kind).toBe('repeater');
    valid(next);
    expect(() => addField(form, createField('section', form), { parent: 'barang' })).toThrow(FormOpError);
    expect(() => addField(form, createField('repeater', form), { parent: 'barang' })).toThrow(FormOpError);
  });

  it('menolak id ganda, induk tak ada, dan indeks di luar jangkauan', () => {
    const form = base();
    expect(() => addField(form, { type: 'text', id: 'umur', label: 'X' })).toThrow('"umur"');
    expect(() => addField(form, { type: 'text', id: 'z', label: 'X' }, { parent: 'tidakAda' })).toThrow(FormOpError);
    expect(() => addField(form, { type: 'text', id: 'z', label: 'X' }, { index: 99 })).toThrow(FormOpError);
    expect(() => addField(form, { type: 'text', id: 'z', label: 'X' }, { index: -1 })).toThrow(FormOpError);
  });

  it('id kolom boleh sama dengan id field di luar tabel', () => {
    const form = base();
    expect(() => valid(addField(form, { type: 'text', id: 'catatan', label: 'X' }, { parent: 'barang' }))).not.toThrow();
  });

  it('tidak mengubah form asal', () => {
    const form = base();
    const before = structuredClone(form);
    addField(form, createField('text', form));
    expect(form).toEqual(before);
  });
});

describe('removeField', () => {
  it('menghapus field dan membersihkan kondisi yang merujuknya', () => {
    const form = removeField(base(), 'status');
    expect(findField(form, 'status')).toBeUndefined();
    expect(findField(form, 'pasangan')?.visibleWhen).toBeUndefined();
    // and: satu anak hilang, satu tersisa
    expect(findField(form, 'catatan')?.requiredWhen).toEqual({ op: 'and', conditions: [{ op: 'notEmpty', field: 'umur' }] });
    // kolom repeater yang merujuk field root juga dibersihkan
    expect(findField(form, { id: 'ket', parent: 'barang' })?.visibleWhen).toBeUndefined();
    // kondisi sesama kolom tetap utuh
    expect(findField(form, { id: 'qty', parent: 'barang' })?.visibleWhen).toBeDefined();
    valid(form);
  });

  it('menghapus section ikut membersihkan rujukan ke isinya', () => {
    const form = removeField(base(), 'detail');
    expect(findField(form, 'umur')).toBeUndefined();
    expect(findField(form, 'catatan')?.requiredWhen).toEqual({ op: 'and', conditions: [{ op: 'eq', field: 'status', value: 'a' }] });
    valid(form);
  });

  it('kondisi not dan and/or yang kehilangan semua anak ikut hilang', () => {
    const form = valid({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'text', id: 'a', label: 'A' },
        { type: 'text', id: 'b', label: 'B', visibleWhen: { op: 'not', condition: { op: 'empty', field: 'a' } } },
        { type: 'text', id: 'c', label: 'C', visibleWhen: { op: 'or', conditions: [{ op: 'empty', field: 'a' }] } },
      ],
    });
    const next = removeField(form, 'a');
    expect(findField(next, 'b')?.visibleWhen).toBeUndefined();
    expect(findField(next, 'c')?.visibleWhen).toBeUndefined();
    valid(next);
  });

  it('menghapus kolom repeater', () => {
    const form = removeField(base(), { id: 'nama', parent: 'barang' });
    expect(findField(form, { id: 'nama', parent: 'barang' })).toBeUndefined();
    expect(findField(form, { id: 'qty', parent: 'barang' })?.visibleWhen).toBeUndefined();
    valid(form);
  });

  it('error bila field tidak ada', () => {
    expect(() => removeField(base(), 'zzz')).toThrow(FormOpError);
  });
});

describe('findReferences', () => {
  it('menemukan semua field yang kondisinya merujuk field ini', () => {
    expect(findReferences(base(), 'status')).toEqual(['pasangan', 'catatan', { id: 'ket', parent: 'barang' }]);
    expect(findReferences(base(), { id: 'nama', parent: 'barang' })).toEqual([{ id: 'qty', parent: 'barang' }]);
    expect(findReferences(base(), 'catatan')).toEqual([]);
  });
});

describe('updateField', () => {
  it('mengubah properti dan menghapus properti dengan undefined', () => {
    let form = updateField(base(), 'catatan', { label: 'Baru', required: true, placeholder: 'x' });
    expect(findField(form, 'catatan')).toMatchObject({ label: 'Baru', required: true, placeholder: 'x' });
    form = updateField(form, 'catatan', { placeholder: undefined });
    expect('placeholder' in findField(form, 'catatan')!).toBe(false);
    valid(form);
  });

  it('menolak mengubah id dan type', () => {
    expect(() => updateField(base(), 'catatan', { id: 'x' })).toThrow(FormOpError);
    expect(() => updateField(base(), 'catatan', { type: 'number' })).toThrow(FormOpError);
  });

  it('mengganti kolom membersihkan kondisi yang menggantung', () => {
    const form = updateField(base(), 'barang', {
      columns: [{ type: 'text', id: 'nama', label: 'Nama' }],
    });
    valid(form);
  });

  it('bisa mengubah properti kolom repeater', () => {
    const form = updateField(base(), { id: 'qty', parent: 'barang' }, { min: 1 });
    expect(findField(form, { id: 'qty', parent: 'barang' })).toMatchObject({ min: 1 });
  });
});

describe('renameField', () => {
  it('mengganti id dan semua rujukan di kondisi', () => {
    const form = renameField(base(), 'status', 'kawin');
    expect(findField(form, 'status')).toBeUndefined();
    expect(findField(form, 'pasangan')?.visibleWhen).toEqual({ op: 'eq', field: 'kawin', value: 'a' });
    expect(findField(form, 'catatan')?.requiredWhen).toMatchObject({ conditions: [{ field: 'umur' }, { field: 'kawin' }] });
    expect(findField(form, { id: 'ket', parent: 'barang' })?.visibleWhen).toEqual({ op: 'eq', field: 'kawin', value: 'a' });
    valid(form);
  });

  it('mengganti id kolom hanya memengaruhi kondisi di repeater itu', () => {
    const form = renameField(base(), { id: 'nama', parent: 'barang' }, 'item');
    expect(findField(form, { id: 'qty', parent: 'barang' })?.visibleWhen).toEqual({ op: 'notEmpty', field: 'item' });
    valid(form);
  });

  it('kolom yang bernama sama menimpa field root, jadi rujukannya tidak ikut berubah', () => {
    const form = valid({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'text', id: 'nama', label: 'Nama' },
        { type: 'text', id: 'x', label: 'X', visibleWhen: { op: 'notEmpty', field: 'nama' } },
        {
          type: 'repeater',
          id: 'r',
          label: 'R',
          columns: [
            { type: 'text', id: 'nama', label: 'Nama kolom' },
            { type: 'text', id: 'y', label: 'Y', visibleWhen: { op: 'notEmpty', field: 'nama' } },
          ],
        },
      ],
    });
    const next = renameField(form, 'nama', 'nama_lengkap');
    expect(findField(next, 'x')?.visibleWhen).toEqual({ op: 'notEmpty', field: 'nama_lengkap' });
    expect(findField(next, { id: 'y', parent: 'r' })?.visibleWhen).toEqual({ op: 'notEmpty', field: 'nama' });
    valid(next);
  });

  it('menolak id tidak valid atau bentrok; id yang sama tidak mengubah apa pun', () => {
    const form = base();
    expect(() => renameField(form, 'status', '1abc')).toThrow(FormOpError);
    expect(() => renameField(form, 'status', 'umur')).toThrow('"umur"');
    expect(renameField(form, 'status', 'status')).toBe(form);
  });
});

describe('moveField', () => {
  it('mengubah urutan', () => {
    const form = moveField(base(), 'catatan', { index: 0 });
    expect(ids(form)).toEqual(['catatan', 'status', 'detail', 'barang']);
    valid(form);
  });

  it('indeks tujuan dihitung setelah field diangkat', () => {
    // [status, detail, catatan, barang] → pindahkan status ke indeks 2 → [detail, catatan, status, barang]
    expect(ids(moveField(base(), 'status', { index: 2 }))).toEqual(['detail', 'catatan', 'status', 'barang']);
  });

  it('memindahkan ke dalam dan keluar section', () => {
    let form = moveField(base(), 'catatan', { parent: 'detail', index: 0 });
    expect(locateField(form, 'catatan')).toMatchObject({ parent: 'detail', index: 0 });
    form = moveField(form, 'umur', { index: 0 });
    expect(locateField(form, 'umur')).toMatchObject({ kind: 'root', index: 0 });
    valid(form);
  });

  it('memindahkan field ke dalam repeater membersihkan kondisi root yang merujuknya', () => {
    const form = moveField(base(), 'umur', { parent: 'barang' });
    expect(locateField(form, { id: 'umur', parent: 'barang' }).kind).toBe('repeater');
    // `catatan` merujuk `umur`, yang kini hanya ada sebagai kolom → rujukan dibuang.
    expect(findField(form, 'catatan')?.requiredWhen).toEqual({ op: 'and', conditions: [{ op: 'eq', field: 'status', value: 'a' }] });
    valid(form);
  });

  it('memindahkan kolom keluar dari repeater membersihkan kondisi antar-kolom', () => {
    const form = moveField(base(), { id: 'nama', parent: 'barang' }, { index: 0 });
    expect(findField(form, { id: 'qty', parent: 'barang' })?.visibleWhen).toBeUndefined();
    valid(form);
  });

  it('pindah ke repeater: kondisi kolom yang merujuk field itu tidak diam-diam berubah merujuk kolom', () => {
    // `ket` (kolom) merujuk field root `status`. Setelah `status` menjadi kolom, rujukan itu dibuang.
    const form = moveField(base(), 'status', { parent: 'barang' });
    expect(findField(form, { id: 'ket', parent: 'barang' })?.visibleWhen).toBeUndefined();
    valid(form);
  });

  it('kondisi milik field yang dipindah: rujukan ke field root tetap, rujukan ke kolom saudara dibuang', () => {
    // `ket` merujuk root `status` → tetap utuh setelah keluar dari tabel.
    const out = moveField(base(), { id: 'ket', parent: 'barang' }, { index: 0 });
    expect(findField(out, 'ket')?.visibleWhen).toEqual({ op: 'eq', field: 'status', value: 'a' });
    // `qty` merujuk kolom saudara `nama` → dibuang, sebab di tingkat atas `nama` bisa berarti hal lain.
    const out2 = moveField(base(), { id: 'qty', parent: 'barang' }, { index: 0 });
    expect(findField(out2, 'qty')?.visibleWhen).toBeUndefined();
    valid(out);
    valid(out2);
  });

  it('pindah antar-repeater tidak membawa rujukan antar-kolom', () => {
    const form = valid({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'repeater', id: 'r1', label: 'R1', columns: [{ type: 'text', id: 'a', label: 'A' }, { type: 'text', id: 'b', label: 'B', visibleWhen: { op: 'notEmpty', field: 'a' } }] },
        { type: 'repeater', id: 'r2', label: 'R2', columns: [{ type: 'text', id: 'x', label: 'X' }] },
      ],
    });
    const next = moveField(form, { id: 'b', parent: 'r1' }, { parent: 'r2' });
    expect(findField(next, { id: 'b', parent: 'r2' })?.visibleWhen).toBeUndefined();
    valid(next);
  });

  it('menolak memindahkan ke dalam diri sendiri atau turunannya', () => {
    const form = valid({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'section', id: 'a', label: 'A', children: [{ type: 'section', id: 'b', label: 'B', children: [] }] },
      ],
    });
    expect(() => moveField(form, 'a', { parent: 'a' })).toThrow(FormOpError);
    expect(() => moveField(form, 'a', { parent: 'b' })).toThrow(FormOpError);
    expect(canMoveField(form, 'b', { parent: 'a', index: 0 })).toBe(true);
  });

  it('menolak section atau repeater masuk ke repeater, dan id yang bentrok di tujuan', () => {
    const form = base();
    expect(canMoveField(form, 'detail', { parent: 'barang' })).toBe(false);
    expect(canMoveField(form, 'barang', { parent: 'barang' })).toBe(false);
    const clash = valid({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'text', id: 'nama', label: 'Nama' },
        { type: 'repeater', id: 'r', label: 'R', columns: [{ type: 'text', id: 'nama', label: 'N' }] },
      ],
    });
    expect(canMoveField(clash, 'nama', { parent: 'r' })).toBe(false);
  });

  it('gagal berarti form asal tidak berubah', () => {
    const form = base();
    const before = structuredClone(form);
    expect(() => moveField(form, 'detail', { parent: 'barang' })).toThrow();
    expect(form).toEqual(before);
  });
});

describe('shiftField', () => {
  it('geser ke atas dan ke bawah, dan berhenti di ujung', () => {
    const form = base();
    expect(ids(shiftField(form, 'catatan', -1))).toEqual(['status', 'catatan', 'detail', 'barang']);
    expect(ids(shiftField(form, 'status', 1))).toEqual(['detail', 'status', 'catatan', 'barang']);
    expect(shiftField(form, 'status', -1)).toBe(form);
    expect(shiftField(form, 'barang', 1)).toBe(form);
  });

  it('bekerja di dalam section dan di dalam kolom repeater', () => {
    let form = shiftField(base(), 'umur', -1);
    expect((form.fields[1] as any).children.map((f: any) => f.id)).toEqual(['umur', 'pasangan']);
    form = shiftField(form, { id: 'nama', parent: 'barang' }, 1);
    expect((form.fields[3] as any).columns.map((f: any) => f.id)).toEqual(['qty', 'nama', 'ket']);
  });
});

describe('duplicateField', () => {
  it('menggandakan tepat setelah aslinya dengan id baru dan label bersalinan', () => {
    const { form, address } = duplicateField(base(), 'catatan');
    expect(address).toBe('catatan_2');
    expect(ids(form)).toEqual(['status', 'detail', 'catatan', 'catatan_2', 'barang']);
    expect(findField(form, 'catatan_2')?.label).toBe('Catatan (salinan)');
    valid(form);
  });

  it('id bernomor dinaikkan, dan melewati nomor yang terpakai', () => {
    let form = addField(base(), { type: 'text', id: 'teks_1', label: 'A' });
    form = addField(form, { type: 'text', id: 'teks_2', label: 'B' });
    expect(duplicateField(form, 'teks_1').address).toBe('teks_3');
  });

  it('section: semua isi mendapat id baru dan kondisi internal diarahkan ke salinan', () => {
    const form = valid({
      schemaVersion: 1,
      title: 'T',
      fields: [
        { type: 'text', id: 'luar', label: 'Luar' },
        {
          type: 'section',
          id: 'bag',
          label: 'Bag',
          children: [
            { type: 'text', id: 'a', label: 'A' },
            { type: 'text', id: 'b', label: 'B', visibleWhen: { op: 'and', conditions: [{ op: 'notEmpty', field: 'a' }, { op: 'notEmpty', field: 'luar' }] } },
          ],
        },
      ],
    });
    const { form: next, address } = duplicateField(form, 'bag');
    expect(address).toBe('bag_2');
    const copy = findField(next, 'bag_2') as any;
    expect(copy.children.map((c: any) => c.id)).toEqual(['a_2', 'b_2']);
    expect(copy.children[1].visibleWhen.conditions.map((c: any) => c.field)).toEqual(['a_2', 'luar']);
    // asli tidak tersentuh
    expect((findField(next, 'b') as any).visibleWhen.conditions[0].field).toBe('a');
    valid(next);
  });

  it('repeater: kolom tetap beridentitas sama (lingkupnya terpisah) dan kondisi kolom utuh', () => {
    const { form, address } = duplicateField(base(), 'barang');
    expect(address).toBe('barang_2');
    const copy = findField(form, 'barang_2') as any;
    expect(copy.columns.map((c: any) => c.id)).toEqual(['nama', 'qty', 'ket']);
    expect(copy.columns[1].visibleWhen).toEqual({ op: 'notEmpty', field: 'nama' });
    valid(form);
  });

  it('kolom repeater: id baru unik di dalam tabel itu', () => {
    const { form, address } = duplicateField(base(), { id: 'nama', parent: 'barang' });
    expect(address).toEqual({ id: 'nama_2', parent: 'barang' });
    expect(((findField(form, 'barang') as any).columns).map((c: any) => c.id)).toEqual(['nama', 'nama_2', 'qty', 'ket']);
    valid(form);
  });

  it('tidak mengubah form asal', () => {
    const form = base();
    const before = structuredClone(form);
    duplicateField(form, 'detail');
    expect(form).toEqual(before);
  });
});
