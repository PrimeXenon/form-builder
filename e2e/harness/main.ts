import { createPrintPreview, printForm } from '@form-builder/print';
import { defineRenderer, type FbRendererElement } from '@form-builder/renderer';

defineRenderer();

export const sampleSchema = {
  schemaVersion: 1,
  title: 'Formulir Pendaftaran Anggota',
  description: 'Isi data dengan lengkap. Kolom bertanda * wajib diisi.',
  fields: [
    {
      type: 'section',
      id: 'data_diri',
      label: 'Data Diri',
      children: [
        { type: 'text', id: 'nama', label: 'Nama lengkap', required: true, placeholder: 'Sesuai KTP' },
        { type: 'number', id: 'umur', label: 'Umur', integer: true, min: 0, max: 150 },
        { type: 'date', id: 'lahir', label: 'Tanggal lahir' },
        { type: 'text', id: 'alamat', label: 'Alamat', multiline: true, description: 'Tuliskan alamat domisili saat ini.' },
        {
          type: 'select',
          id: 'status',
          label: 'Status pernikahan',
          options: [{ value: 'lajang', label: 'Lajang' }, { value: 'menikah', label: 'Menikah' }],
        },
        { type: 'text', id: 'pasangan', label: 'Nama pasangan', visibleWhen: { op: 'eq', field: 'status', value: 'menikah' } },
        {
          type: 'select',
          id: 'hobi',
          label: 'Hobi',
          multiple: true,
          options: [{ value: 'baca', label: 'Membaca' }, { value: 'musik', label: 'Musik' }, { value: 'olahraga', label: 'Olahraga' }],
        },
        { type: 'checkbox', id: 'setuju', label: 'Saya menyetujui syarat dan ketentuan', required: true },
      ],
    },
    {
      type: 'repeater',
      id: 'barang',
      label: 'Barang bawaan',
      columns: [
        { type: 'text', id: 'nama', label: 'Nama barang', required: true },
        { type: 'number', id: 'qty', label: 'Jumlah', min: 1 },
      ],
    },
  ],
};

export const sampleValues = {
  nama: 'Budi Santoso',
  umur: 30,
  lahir: '1996-05-05',
  alamat: 'Jl. Merdeka No. 1\nJakarta Pusat',
  status: 'lajang',
  hobi: ['musik', 'olahraga'],
  setuju: true,
  barang: [{ nama: 'Pensil', qty: 3 }, { nama: 'Buku tulis', qty: 2 }],
};

declare global {
  interface Window {
    mountParity(schema: unknown, values: Record<string, unknown>): void;
  }
}

const out = document.getElementById('output')!;
const log = (type: string, detail: unknown) => {
  out.textContent = `${type}\n${JSON.stringify(detail, null, 2)}`;
};

window.mountParity = (schema, values) => {
  const left = document.getElementById('render')!;
  const right = document.getElementById('print')!;
  left.replaceChildren();
  const el = document.createElement('fb-renderer') as FbRendererElement;
  el.setAttribute('submit-label', 'Daftar');
  el.setAttribute('zoom', '1'); // 100% = ukuran kertas sebenarnya, sama dengan pratinjau print di bawah
  for (const t of ['fb-change', 'fb-submit', 'fb-invalid', 'fb-schema-error']) {
    el.addEventListener(t, (e) => log(t, (e as CustomEvent).detail));
  }
  left.append(el);
  el.schema = schema;
  el.values = values;
  // Instance print dibuat ulang dengan memasang pratinjau di host baru.
  const host = document.createElement('div');
  right.replaceChildren(host);
  createPrintPreview(host, { schema, values, zoom: 1 });
  document.getElementById('print-btn')!.onclick = () => void printForm({ schema, values: el.values, title: 'Formulir Pendaftaran' });
};

window.mountParity(sampleSchema, sampleValues);
