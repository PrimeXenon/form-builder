# @form-builder/renderer

Menampilkan skema JSON sebagai form yang bisa diisi, dalam elemen `<fb-renderer>` (Shadow DOM, terisolasi dari
gaya dan skrip halaman host). Dokumentasi lengkap ada di [README utama](../../README.md).

```html
<fb-renderer id="form" submit-label="Kirim"></fb-renderer>

<script type="module">
  import '@form-builder/renderer/register'; // mendaftarkan <fb-renderer>

  const form = document.getElementById('form');
  form.schema = skemaJson;
  form.addEventListener('fb-submit', (e) => console.log(e.detail.values));
  form.addEventListener('fb-invalid', (e) => console.log(e.detail.errors));
</script>
```

## API

- **Atribut:** `schema` (JSON), `values` (JSON), `disabled`, `no-submit`, `submit-label`, `zoom` (`fit` atau skala, mis. `1.25`).
- **Properti:** `schema`, `values`, `disabled`, `zoom`, `customControls`. Menetapkan properti lebih disarankan daripada atribut.
- **Metode:** `validate()`, `submit()` (keduanya mengembalikan `{ valid, errors, values }`), `reset()`, `getValues()`.
- **Event** (bubbles + composed): `fb-change` `{values, errors}`, `fb-submit` `{values}` (hanya bila valid, nilai sudah
  dibersihkan dari field tersembunyi), `fb-invalid` `{errors}`, `fb-schema-error` `{issues}`, `fb-zoom` `{zoom}`.
- **Tampilan:** lembar kertas ala PDF viewer (ukuran dari `page` pada skema, bawaan A4) dengan toolbar zoom.
  `zoom=1` = ukuran kertas sebenarnya; bawaan `fit` (pas lebar, tidak pernah membesar).

## Impor

- `@form-builder/renderer/register` mendaftarkan elemen secara otomatis (efek samping).
- `@form-builder/renderer` mengekspor `defineRenderer(tag?)`, `FbRendererElement`, dan kelas `FormRenderer` (kontroler
  tanpa Web Component, untuk dirender ke elemen sendiri).

## Tema

Atur variabel `--fb-*` pada elemen (mis. `fb-renderer { --fb-color-primary: #0f766e; }`). Daftar variabel ada di README
utama.

Preact dan dependensi lain sudah dibundel di dalam paket ini.

## Berkas `.min.js` (tanpa bundler)

`dist/min/form-builder-renderer.min.js` adalah berkas tunggal yang mandiri dan sudah diminify, untuk halaman yang hanya menyisipkan
`<script type="module" src="...">`. Elemen terdaftar otomatis begitu berkas dimuat; skema bisa dikirim server lewat atribut `schema`. Lihat
bagian "Halaman server-rendered" di [README utama](../../README.md).
