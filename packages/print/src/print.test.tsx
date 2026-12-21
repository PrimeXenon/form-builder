// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createPrintPreview, pageCss, renderPrintDocument } from './index.js';

const schema = {
  schemaVersion: 1,
  title: 'Formulir Pendaftaran',
  description: 'Isi dengan lengkap.',
  fields: [
    {
      type: 'section',
      id: 'data',
      label: 'Data Diri',
      children: [
        { type: 'text', id: 'nama', label: 'Nama', required: true },
        { type: 'text', id: 'alamat', label: 'Alamat', multiline: true },
        { type: 'number', id: 'umur', label: 'Umur' },
        { type: 'date', id: 'lahir', label: 'Tanggal lahir' },
        { type: 'select', id: 'status', label: 'Status', options: [{ value: 'menikah', label: 'Menikah' }, { value: 'lajang', label: 'Lajang' }] },
        { type: 'text', id: 'pasangan', label: 'Pasangan', visibleWhen: { op: 'eq', field: 'status', value: 'menikah' } },
        { type: 'select', id: 'hobi', label: 'Hobi', multiple: true, options: [{ value: 'baca', label: 'Membaca' }, { value: 'musik', label: 'Musik' }] },
        { type: 'checkbox', id: 'setuju', label: 'Saya setuju' },
      ],
    },
    {
      type: 'repeater',
      id: 'barang',
      label: 'Barang',
      columns: [{ type: 'text', id: 'nama', label: 'Nama barang' }, { type: 'number', id: 'qty', label: 'Qty' }],
    },
  ],
};

const values = {
  nama: 'Budi Santoso',
  alamat: 'Jl. Merdeka 1\nJakarta',
  umur: 30,
  lahir: '1996-05-05',
  status: 'lajang',
  pasangan: 'tersembunyi',
  hobi: ['musik'],
  setuju: true,
  barang: [{ nama: 'Pensil', qty: 3 }, { nama: 'Buku', qty: 1 }],
};

function freshDoc() {
  return document.implementation.createHTMLDocument('');
}
const text = (doc: Document, sel: string) => doc.querySelector(sel)?.textContent;

describe('pageCss', () => {
  it('A4 portrait dengan margin bawaan', () => {
    expect(pageCss({})).toBe('@page { size: 210mm 297mm; margin: 15mm; }');
  });
  it('landscape menukar lebar dan tinggi; ukuran dan margin dapat diatur', () => {
    expect(pageCss({ paper: 'Letter', orientation: 'landscape', marginMm: 10 })).toBe(
      '@page { size: 279.4mm 215.9mm; margin: 10mm; }',
    );
  });
});

describe('renderPrintDocument', () => {
  it('mengatur judul dokumen, bahasa, dan @page', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema, values, title: 'Pendaftaran Budi' });
    expect(doc.title).toBe('Pendaftaran Budi');
    expect(doc.documentElement.lang).toBe('id');
    expect(doc.head.textContent).toContain('@page { size: 210mm 297mm');
  });

  it('menampilkan nilai sebagai teks statis, tanpa elemen input', () => {
    const doc = freshDoc();
    const r = renderPrintDocument(doc, { schema, values });
    expect(r.ok).toBe(true);
    expect(doc.querySelectorAll('input, textarea, select, button')).toHaveLength(0);
    expect(text(doc, '#fb-nama')).toBe('Budi Santoso');
    expect(text(doc, '#fb-alamat')).toBe('Jl. Merdeka 1\nJakarta');
    expect(text(doc, '#fb-umur')).toBe('30');
    expect(text(doc, '#fb-status')).toBe('Lajang');
  });

  it('tanggal diformat dalam bahasa Indonesia', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema, values });
    expect(text(doc, '#fb-lahir')).toBe('5 Mei 1996');
  });

  it('field tersembunyi oleh kondisi tidak dicetak', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema, values });
    expect(doc.querySelector('#fb-pasangan')).toBeNull();
    renderPrintDocument(freshDoc(), { schema, values: { ...values, status: 'menikah' } });
  });

  it('pilihan ganda dan checkbox menampilkan kotak dengan status centang', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema, values });
    const boxes = [...doc.querySelectorAll('#fb-hobi .fb-box')].map((b) => b.getAttribute('data-checked'));
    expect(boxes).toEqual(['false', 'true']);
    expect(doc.querySelector('[data-type="checkbox"] .fb-box')?.getAttribute('data-checked')).toBe('true');
  });

  it('repeater: baris tercetak tanpa tombol tambah/hapus', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema, values });
    const rows = [...doc.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent));
    expect(rows).toEqual([['Pensil', '3'], ['Buku', '1']]);
    expect(doc.querySelectorAll('thead th')).toHaveLength(2);
  });

  it('form kosong tetap tercetak sebagai kolom isian kosong', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema });
    expect(text(doc, '#fb-nama')).toBe('');
    expect(doc.querySelector('.fb-empty')).not.toBeNull();
  });

  it('skema tidak valid mengembalikan masalah dan menampilkan pesan', () => {
    const doc = freshDoc();
    const r = renderPrintDocument(doc, { schema: { schemaVersion: 1, title: 'x', fields: [{ type: 'foo', id: 'a', label: 'A' }] } });
    expect(r.ok).toBe(false);
    expect(doc.querySelector('.fb-schema-error')).not.toBeNull();
  });
});

describe('kertas dari skema', () => {
  const css = (doc: Document) => doc.head.querySelector('style')!.textContent!;

  it('dokumen cetak memakai `page` pada skema', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema: { ...schema, page: { paper: 'F4', orientation: 'landscape', marginMm: 10 } } });
    expect(css(doc)).toContain('@page { size: 330mm 215mm; margin: 10mm; }');
  });

  it('kertas di skema yang tidak dikenal memakai A4', () => {
    const doc = freshDoc();
    const r = renderPrintDocument(doc, { schema: { ...schema, page: { paper: 'A0', orientation: 'landscape', marginMm: 10 } } });
    expect(r.ok).toBe(true);
    expect(css(doc)).toContain('@page { size: 297mm 210mm; margin: 10mm; }');
  });

  it('opsi pemanggil menimpa skema; yang tidak diisi tetap dari skema', () => {
    const doc = freshDoc();
    renderPrintDocument(doc, { schema: { ...schema, page: { paper: 'F4', marginMm: 10 } }, paper: 'A5' });
    expect(css(doc)).toContain('@page { size: 148mm 210mm; margin: 10mm; }');
  });
});

describe('createPrintPreview', () => {
  it('merender di shadow root sebagai lembar kertas bergaya PDF viewer dan tidak menyentuh halaman host', () => {
    const headBefore = document.head.innerHTML;
    const host = document.createElement('div');
    document.body.append(host);
    const preview = createPrintPreview(host, { schema, values, marginMm: 20, zoom: 1 });
    const sheet = host.shadowRoot!.querySelector<HTMLElement>('.fb-sheet')!;
    expect(sheet.style.width).toBe('210mm');
    expect(sheet.style.padding).toBe('20mm');
    expect(sheet.style.minHeight).toBe('297mm');
    expect(host.shadowRoot!.querySelector('#fb-nama')?.textContent).toBe('Budi Santoso');
    expect(host.shadowRoot!.querySelector('.fb-zoombar')).not.toBeNull();
    expect(document.head.innerHTML).toBe(headBefore);
    expect(host.children).toHaveLength(0);
    preview.update({ schema, values, paper: 'A5', zoom: 1 });
    expect(host.shadowRoot!.querySelector<HTMLElement>('.fb-sheet')!.style.width).toBe('148mm');
  });

  it('toolbar zoom memperbesar dan memperkecil lembar', () => {
    const host = document.createElement('div');
    document.body.append(host);
    createPrintPreview(host, { schema, values, zoom: 1 });
    const root = host.shadowRoot!;
    const btn = (label: string) => root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const zoomOf = () => root.querySelector<HTMLElement>('.fb-sheet')!.style.zoom;
    expect(zoomOf()).toBe('1');
    btn('Perbesar').click();
    expect(zoomOf()).toBe('1.25');
    btn('Perkecil').click();
    btn('Perkecil').click();
    expect(zoomOf()).toBe('0.75');
    expect(root.querySelector('.fb-zoom-value')!.textContent).toBe('75%');
  });
});
