# @form-builder/builder

Editor visual yang **menghasilkan skema JSON**, dalam elemen `<fb-builder>` (Shadow DOM). Builder tidak menyimpan
apa pun: host menyimpan skema dari event `fb-change`. Dokumentasi lengkap ada di [README utama](../../README.md).

```html
<fb-builder id="builder" style="height: 80vh"></fb-builder>

<script type="module">
  import '@form-builder/builder/register'; // mendaftarkan <fb-builder>

  const builder = document.getElementById('builder');
  builder.schema = skemaTersimpan; // kosongkan untuk form baru
  builder.addEventListener('fb-change', (e) => {
    const { schema, valid } = e.detail;
    if (valid) simpan(schema); // jangan simpan skema setengah jadi
  });
</script>
```

## API

- **Atribut / properti:** `schema`. Membaca `el.schema` memberi skema saat ini; menetapkannya memuat skema lain
  (dan **menyetel ulang riwayat undo** serta seleksi).
- **Metode:** `getSchema()`, `undo()`, `redo()`.
- **Event** (bubbles + composed): `fb-change` `{schema, valid, issues}`, `fb-select` `{address}`,
  `fb-schema-error` `{issues}`.

## Fitur

Palet dan kanvas (klik atau seret untuk menambah, seret field untuk memindah), panel properti, editor opsi pilihan
dan kondisi, undo/redo (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y), pratinjau interaktif, dan impor/ekspor JSON. Kanvas memakai
lapisan tampilan yang sama dengan renderer dan print, berupa lembar kertas ala PDF viewer dengan zoom. Kertas
(A3, A4, A5, A6, B4, B5, F4, Letter, Legal dalam mm), orientasi, dan margin diatur di panel "Pengaturan form" dan
tersimpan di `page` pada skema.

## Catatan

- `valid: false` berarti skema sementara belum layak disimpan (mis. regex belum selesai diketik).
- Builder mengisi tinggi elemen hostnya (minimal 520px); beri tinggi lewat CSS.
- Drag-drop tidak jalan di layar sentuh; klik palet dan tombol toolbar field tetap tersedia.
- Paket ini membundel renderer (untuk pratinjau) dan Preact di dalamnya.

## Berkas `.min.js` (tanpa bundler)

`dist/min/form-builder-builder.min.js` adalah berkas tunggal yang mandiri dan sudah diminify, untuk halaman yang hanya menyisipkan
`<script type="module" src="...">`. Elemen terdaftar otomatis begitu berkas dimuat; skema bisa dikirim server lewat atribut `schema`. Lihat
bagian "Halaman server-rendered" di [README utama](../../README.md).
