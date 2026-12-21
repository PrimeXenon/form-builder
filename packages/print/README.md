# @form-builder/print

Tampilan form yang sama dengan renderer, untuk **dicetak atau disimpan sebagai PDF** lewat dialog cetak browser.
Tanpa server. PDF berisi teks asli (bisa dipilih dan dicari). Dokumentasi lengkap ada di
[README utama](../../README.md).

```js
import { printForm } from '@form-builder/print';

const handle = await printForm({
  schema: skemaJson,
  values: form.getValues(),
  title: 'Pendaftaran',     // nama berkas bawaan saat "Simpan sebagai PDF"
  paper: 'A4',              // 'A4' | 'A5' | 'Letter' | 'Legal'
  orientation: 'portrait',  // 'portrait' | 'landscape'
  marginMm: 15,
});
// handle.result: { ok: true, form } atau { ok: false, issues } (dialog tidak dibuka bila skema tidak valid)
// handle.done: promise yang selesai saat dialog cetak ditutup
```

## API

- `printForm(options)` mencetak lewat iframe tersembunyi yang terisolasi dari halaman host, lalu membuka dialog
  cetak. Pengguna memilih "Simpan sebagai PDF".
- `createPrintPreview(hostElement, options)` menampilkan halaman di layar dengan lebar kertas sebenarnya, bergaya PDF
  viewer dengan toolbar zoom (opsi `zoom`: `1` atau `'fit'`; `update(options)`, `destroy()`).
- `renderPrintDocument(document, options)` merender ke dokumen yang Anda sediakan.
- `pageCss`, `pageSize` untuk ukuran kertas dan margin. Kertas diambil dari `page` pada skema; `paper`, `orientation`,
  dan `marginMm` pada opsi menimpanya.

Nilai tampil sebagai teks statis (mode baca-saja). Tidak ada unduhan PDF langsung tanpa dialog cetak.

## Catatan

- `printForm` berjalan di dokumen iframe terpisah, jadi variabel tema `--fb-*` dari halaman host tidak berlaku;
  hasil cetak memakai nilai bawaan.
- Font memakai tumpukan font sistem, sehingga huruf di PDF bergantung pada OS.
- Preact dan dependensi lain sudah dibundel di dalam paket ini.

## Berkas `.min.js` (tanpa bundler)

`dist/min/form-builder-print.min.js` adalah berkas tunggal yang mandiri dan sudah diminify, untuk halaman yang hanya menyisipkan
`<script type="module" src="...">`. Fungsinya diimpor dengan `import("/vendor/form-builder-print.min.js")` bahkan dari skrip biasa. Lihat
bagian "Halaman server-rendered" di [README utama](../../README.md).
