# Form Builder

Library untuk **merancang**, **menampilkan**, dan **mencetak** form dari satu skema JSON, yang bisa disematkan
ke aplikasi apa pun tanpa merusak gaya atau skrip aplikasi host.

| Paket | Fungsi |
| --- | --- |
| `@form-builder/core` | Skema JSON, validasi, logika kondisi, operasi penyuntingan skema. Tanpa DOM, jadi bisa dipakai juga di server. |
| `@form-builder/builder` | Editor visual yang **menghasilkan** skema JSON (`<fb-builder>`). |
| `@form-builder/renderer` | Menampilkan skema sebagai form yang bisa diisi (`<fb-renderer>`). |
| `@form-builder/print` | Tampilan yang sama untuk dicetak atau disimpan sebagai PDF lewat dialog cetak browser. |
| `@form-builder/react`, `@form-builder/vue` | Pembungkus tipis untuk React dan Vue. |

Builder, renderer, dan hasil cetak memakai satu lapisan tampilan dan satu stylesheet, jadi hasilnya sama.

**Library saja, tanpa backend.** Builder hanya menghasilkan JSON; menyimpannya (dan menyimpan isian pengguna) adalah
urusan aplikasi host. Teks antarmuka saat ini hanya Bahasa Indonesia, dan sudah dipisah ke berkas tersendiri
supaya terjemahan mudah ditambahkan.

## Daftar isi

- [Mulai cepat](#mulai-cepat)
- [Halaman server-rendered (tanpa bundler)](#halaman-server-rendered-tanpa-bundler)
- [Isolasi dari aplikasi host](#isolasi-dari-aplikasi-host)
- [Skema JSON](#skema-json)
- [Renderer](#renderer)
- [Builder](#builder)
- [Cetak dan PDF](#cetak-dan-pdf)
- [React](#react)
- [Vue](#vue)
- [Validasi di server](#validasi-di-server)
- [Tema](#tema)
- [Pengembangan](#pengembangan)
- [Keputusan desain](#keputusan-desain)
- [Batasan yang perlu diketahui](#batasan-yang-perlu-diketahui)

## Mulai cepat

> **Status pemasangan:** paket belum dipublikasikan ke registry mana pun (library ini untuk pemakaian internal).
> Jalankan `mise exec -- pnpm build`; hasilnya ada di `packages/*/dist`. Untuk halaman tanpa bundler, pakai berkas
> tunggal `packages/*/dist/min/*.min.js` ([lihat di bawah](#halaman-server-rendered-tanpa-bundler)). Cara
> distribusi untuk aplikasi ber-bundler (tarball atau registry) masih akan ditetapkan.

HTML polos, tanpa framework (contoh lengkapnya ada di [`examples/plain-html`](examples/plain-html/index.html)):

```html
<fb-builder id="builder"></fb-builder>
<fb-renderer id="form"></fb-renderer>

<script type="module">
  import '@form-builder/builder/register';   // mendaftarkan <fb-builder>
  import '@form-builder/renderer/register';  // mendaftarkan <fb-renderer>

  const builder = document.getElementById('builder');
  const form = document.getElementById('form');

  builder.addEventListener('fb-change', (e) => {
    const { schema, valid } = e.detail;
    if (valid) form.schema = schema;        // simpan `schema` di tempat Anda sendiri
  });

  form.addEventListener('fb-submit', (e) => console.log(e.detail.values));
</script>
```

## Halaman server-rendered (tanpa bundler)

Untuk halaman yang dirender server (PHP, Laravel Blade, Django, dsb.) dan hanya menyisipkan `<script>`, pakai berkas
tunggal hasil build. Setiap berkas mandiri (membawa Preact dan Zod sendiri), sudah diminify, dan mendaftarkan
elemennya otomatis begitu dimuat:

| Berkas | Isi | Ukuran (gzip) |
| --- | --- | --- |
| `packages/renderer/dist/min/form-builder-renderer.min.js` | `<fb-renderer>` | 133 kB (38 kB) |
| `packages/builder/dist/min/form-builder-builder.min.js` | `<fb-builder>` | 182 kB (51 kB) |
| `packages/print/dist/min/form-builder-print.min.js` | `printForm`, `createPrintPreview` | 129 kB (37 kB) |

Salin ke folder statis aplikasi (mis. `/vendor/form-builder/`). Sourcemap (`*.min.js.map`) bersifat opsional. Saat
rilis, tambahkan nomor versi pada nama berkas agar cache browser tidak menyimpan versi lama.

**Skema lewat atribut.** Server menaruh JSON langsung di atribut `schema` (dan `values` untuk nilai awal); form tampil
tanpa JavaScript tambahan:

```html
<fb-renderer id="form" submit-label="Simpan"
  schema="{{ skema_json_ter-escape }}"
  values="{{ nilai_json_ter-escape }}"></fb-renderer>

<script type="module" src="/vendor/form-builder/form-builder-renderer.min.js"></script>
```

JSON **wajib di-escape sebagai atribut HTML** (tanda kutip menjadi `&quot;`): di PHP `htmlspecialchars(json_encode($skema), ENT_QUOTES)`,
di Blade dan Django cukup keluaran biasa karena auto-escape menanganinya (contoh template ini belum diuji di
framework-nya; dasarnya escape HTML standar). Mengganti atribut setelah halaman dimuat merender ulang form, dan atribut
yang rusak dilaporkan lewat `fb-schema-error` tanpa membuat halaman error.

**Mengirim hasil ke server.** Input di dalam Shadow DOM **tidak ikut terkirim** oleh `<form method="post">` biasa.
Tangkap event lalu kirim JSON:

```html
<script>
  document.getElementById('form').addEventListener('fb-submit', function (e) {
    fetch('/simpan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(e.detail.values) });
  });
</script>
```

**Builder** dipakai serupa: `<fb-builder schema="...">` memuat skema tersimpan, dan skema dikirim ke server dari
`fb-change` bila `valid` (atau dari `getSchema()`).

**Cetak** dimuat hanya saat dibutuhkan, bahkan dari skrip biasa (bukan module), lewat `import()` dinamis:

```js
import('/vendor/form-builder/form-builder-print.min.js').then(function (m) {
  return m.printForm({ schema: skema, values: nilai, title: 'Formulir' });
});
```

Contoh lengkap yang jalan: [`examples/server-rendered`](examples/server-rendered/index.html) (renderer dan cetak) dan
[`builder.html`](examples/server-rendered/builder.html). Berkas diuji apa adanya di Chromium (tanpa Vite atau bundler)
oleh `e2e/min.spec.ts`. Berkas dimuat sebagai ES module (`<script type="module">`) dengan target ES2022, yaitu browser
modern; browser yang lebih lama belum didukung.

## Isolasi dari aplikasi host

Setiap elemen merender ke dalam **Shadow DOM** dengan `:host { all: initial }`, dan tiap paket membawa salinan
Preact-nya sendiri. Akibatnya:

- CSS global host (reset, `button { ... }`, framework CSS) tidak masuk ke dalam form.
- CSS library tidak keluar dan tidak memengaruhi halaman host.
- Versi React/Vue/Preact di host tidak bentrok dengan library.
- Event (`fb-*`) dikirim dengan `bubbles` dan `composed`, jadi bisa didengarkan dari elemen mana pun di atasnya.

Mengubah tampilan dilakukan lewat [variabel CSS `--fb-*`](#tema), bukan lewat selektor ke bagian dalam.

## Skema JSON

```json
{
  "schemaVersion": 1,
  "title": "Pendaftaran",
  "description": "Isi dengan lengkap.",
  "fields": [
    { "type": "text", "id": "nama", "label": "Nama", "required": true },
    {
      "type": "select", "id": "status", "label": "Status",
      "options": [{ "value": "lajang", "label": "Lajang" }, { "value": "menikah", "label": "Menikah" }]
    },
    {
      "type": "text", "id": "pasangan", "label": "Nama pasangan",
      "visibleWhen": { "op": "eq", "field": "status", "value": "menikah" }
    }
  ]
}
```

Kertas disimpan di skema lewat `page` (opsional; bila kosong: A4 portrait, margin 15 mm). Builder mengisinya dari
panel "Pengaturan form", dan builder, renderer, serta print membacanya, jadi ketiganya menampilkan kertas yang sama:

```json
{ "page": { "paper": "F4", "orientation": "landscape", "marginMm": 20 } }
```

| `paper` | Ukuran (lebar × tinggi, portrait) |
| --- | --- |
| `A3` | 297 × 420 mm |
| `A4` | 210 × 297 mm |
| `A5` | 148 × 210 mm |
| `A6` | 105 × 148 mm |
| `B4` | 250 × 353 mm |
| `B5` | 176 × 250 mm |
| `F4` | 215 × 330 mm |
| `Letter` | 215,9 × 279,4 mm |
| `Legal` | 215,9 × 355,6 mm |

`orientation`: `portrait` (bawaan) atau `landscape`. `marginMm`: 0–50. Nilai `paper` yang tidak ada di daftar ini
(mis. dari versi library yang lebih baru) tidak menolak skema: builder, renderer, dan print memakai **A4**. Daftar ini juga tersedia sebagai `PAPER_SIZES`
di `@form-builder/core`.

Properti umum setiap field: `id` (huruf/angka/garis bawah, diawali huruf atau `_`, unik di seluruh form),
`label`, `description`, `required`, `visibleWhen`, `requiredWhen`.

| `type` | Properti tambahan | Bentuk nilai |
| --- | --- | --- |
| `text` | `placeholder`, `multiline`, `minLength`, `maxLength`, `pattern` (regex) | `string` |
| `number` | `placeholder`, `min`, `max`, `integer`, `unit` | `number` |
| `date` | `min`, `max` (`YYYY-MM-DD`) | `string` `YYYY-MM-DD` |
| `select` | `options: [{value, label}]` (minimal satu), `multiple` | `string`, atau `string[]` bila `multiple` |
| `checkbox` | (`required` berarti harus dicentang) | `boolean` |
| `section` | `children: Field[]` (pengelompokan, boleh bersarang) | tidak punya nilai sendiri |
| `repeater` | `columns: Field[]` (field biasa), `minRows`, `maxRows` | `Array<Record<string, nilai>>` |
| `x-...` | `props` bebas; lihat [field kustom](#field-kustom-lanjutan) | bebas |

> `unit` pada field `number` tersimpan di skema, tetapi belum ditampilkan di renderer/print dan belum bisa diatur di builder.

### Kondisi

`visibleWhen` menyembunyikan field (dan nilainya tidak ikut hasil validasi); `requiredWhen` mewajibkan field
hanya saat kondisinya terpenuhi.

```json
{ "op": "eq", "field": "status", "value": "menikah" }
{ "op": "and", "conditions": [ {...}, {...} ] }
{ "op": "not", "condition": { ... } }
```

Operator: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains` (membutuhkan `field` dan `value`); `in` (`field` dan
`values`); `empty`, `notEmpty` (`field`); serta penggabung `and`, `or`, `not`. Kondisi dievaluasi tanpa `eval`.
Di dalam kolom `repeater`, id kolom menutupi id field tingkat-atas dengan nama yang sama.

### Versi dan validasi skema

`parseFormDefinition(raw)` dari `@form-builder/core` memigrasikan skema lama, memvalidasi bentuknya, lalu memeriksa
keutuhannya (id unik, rujukan kondisi valid, opsi tidak ganda, `min` tidak melebihi `max`). Hasilnya
`{ success: true, data }` atau `{ success: false, issues: [{ path, message }] }`. Renderer dan builder memanggilnya
sendiri, jadi skema yang tidak valid ditampilkan sebagai pesan kesalahan, bukan membuat halaman error.

## Renderer

```html
<fb-renderer id="form" submit-label="Kirim"></fb-renderer>
```

| | |
| --- | --- |
| **Atribut** | `schema` (JSON), `values` (JSON), `disabled`, `no-submit` (sembunyikan tombol kirim), `submit-label`, `zoom` (`fit` atau skala, mis. `1.25`) |
| **Properti** | `schema`, `values`, `disabled`, `zoom`, `customControls` |
| **Metode** | `validate()` dan `submit()` (mengembalikan `{ valid, errors, values }`), `reset()` (mengosongkan nilai), `getValues()` |
| **Event** | `fb-change` `{values, errors}`, `fb-submit` `{values}`, `fb-invalid` `{errors}`, `fb-schema-error` `{issues}`, `fb-zoom` `{zoom}` |

- **Tampilan ala PDF viewer.** Form tampil di atas lembar kertas (ukuran dari `page` pada skema) di atas latar abu-abu,
  dengan toolbar zoom: perkecil, perbesar, klik persen untuk kembali ke 100%, dan "Pas lebar". Ctrl/⌘ + roda mouse
  juga memperbesar/memperkecil. `zoom="1"` (100%) adalah ukuran kertas sebenarnya (96 dpi); bawaannya `fit`, yaitu
  mengecil agar muat di lebar elemen dan tidak pernah membesar. Pemenggalan baris sama di semua zoom. Pada elemen yang
  diberi tinggi lewat CSS, lembar menggulir di dalam elemen; tanpa tinggi, elemen tumbuh mengikuti isi.
- Lewat **properti** (`el.schema = objek`) lebih disarankan daripada atribut, karena tidak perlu serialisasi JSON.
- `fb-submit` hanya dikirim bila valid, dan `values`-nya **sudah dibersihkan**: field yang tersembunyi karena
  kondisi tidak ikut. `fb-invalid` dikirim bila ada error; kuncinya berupa path field, mis. `nama` atau `barang.0.qty`.
- Tanpa tombol bawaan: beri `no-submit`, lalu panggil `form.submit()` dari tombol Anda sendiri.

## Builder

```html
<fb-builder id="builder"></fb-builder>
```

Builder tidak menyimpan apa pun. Host menyimpan skema dari event `fb-change`.

| | |
| --- | --- |
| **Atribut / properti** | `schema` — kosong berarti form baru. Membaca `el.schema` memberi skema saat ini; menetapkannya memuat skema lain. |
| **Metode** | `getSchema()`, `undo()`, `redo()` |
| **Event** | `fb-change` `{schema, valid, issues}`, `fb-select` `{address}`, `fb-schema-error` `{issues}` |

Fitur: palet dan kanvas berupa lembar kertas ala PDF viewer dengan zoom (klik atau seret dari palet; seret field
untuk memindah, termasuk ke dalam dan keluar `section`), pilihan kertas dan margin dalam mm (panel "Pengaturan form",
tersimpan di `page` pada skema), panel properti, editor opsi pilihan, editor kondisi, undo/redo (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y),
mode pratinjau interaktif, serta impor/ekspor JSON.

**Perhatikan `valid`.** Skema bisa sementara tidak valid saat sedang disunting (mis. regex yang belum selesai
diketik). Builder tetap mengirim `fb-change`, tetapi dengan `valid: false`; jangan simpan skema seperti itu.

**Tinggi.** Builder mengisi tinggi elemen hostnya (minimal 520px). Beri tinggi lewat CSS, mis.
`fb-builder { height: 80vh }`.

**Memuat ulang skema menyetel ulang riwayat undo.** Kalau Anda menyimpan skema dari `fb-change` lalu langsung
memberikannya kembali lewat `el.schema`, riwayat dan seleksi ikut hilang. Pembungkus React dan Vue sudah
menangani ini (skema yang berasal dari builder sendiri diabaikan); di HTML polos, cukup jangan menetapkannya ulang.

## Cetak dan PDF

Hasil cetak memakai tampilan yang sama dengan renderer, dalam mode baca-saja (nilai tampil sebagai teks statis).
PDF dibuat di browser lewat dialog cetak, sehingga teksnya tetap bisa dipilih dan dicari. Tidak ada server.

```js
import { printForm, createPrintPreview } from '@form-builder/print';

await printForm({
  schema,                 // skema JSON
  values: form.getValues(),
  title: 'Pendaftaran',   // menjadi nama berkas bawaan saat "Simpan sebagai PDF"
  paper: 'A4',            // 'A3' | 'A4' | 'A5' | 'A6' | 'B4' | 'B5' | 'F4' | 'Letter' | 'Legal'
  orientation: 'portrait',// 'portrait' | 'landscape'
  marginMm: 15,
});
// paper, orientation, dan marginMm bersifat opsional: bila tidak diisi, dipakai `page` pada skema.
```

`printForm` mencetak lewat iframe tersembunyi (terisolasi dari halaman) dan membuka dialog cetak; pengguna dapat
memilih "Simpan sebagai PDF". Bila skema tidak valid, dialog tidak dibuka dan hasilnya ada di `handle.result`.
`createPrintPreview(hostElement, options)` menampilkan di layar lembar kertas dengan lebar sebenarnya, dengan tampilan
PDF viewer dan toolbar zoom yang sama seperti renderer (opsi `zoom`: `1` atau `'fit'`).

## React

```tsx
import { useRef, useState } from 'react';
import { FormBuilder, FormRenderer, type FormRendererHandle } from '@form-builder/react';

export function Editor() {
  const [schema, setSchema] = useState<unknown>(initialSchema);
  return (
    <FormBuilder
      style={{ height: 600 }}
      schema={schema}
      onChange={({ schema, valid }) => valid && setSchema(schema)}
    />
  );
}

export function Isi({ schema }: { schema: unknown }) {
  const ref = useRef<FormRendererHandle>(null);
  return (
    <>
      <FormRenderer ref={ref} schema={schema} hideSubmit onSubmit={({ values }) => save(values)} />
      <button onClick={() => ref.current?.submit()}>Simpan</button>
    </>
  );
}
```

- `FormRenderer`: props `schema`, `values`, `disabled`, `hideSubmit`, `submitLabel`, `customControls`, `onChange`,
  `onSubmit`, `onInvalid`, `onSchemaError`, `className`, `style`, `id`. Ref: `validate()`, `submit()`, `reset()`,
  `getValues()`, `element`.
- `FormBuilder`: props `schema`, `onChange`, `onSelect`, `onSchemaError`, `className`, `style`, `id`. Ref:
  `getSchema()`, `undo()`, `redo()`, `element`.
- Ganti `schema` dengan **objek baru** untuk memuat skema lain; perubahan di dalam objek yang sama tidak terdeteksi.
- `values` boleh dikendalikan: nilai yang berasal dari `onChange` dan dikembalikan apa adanya tidak memuat ulang form.

## Vue

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { FormBuilder, FormRenderer } from '@form-builder/vue';

const schema = ref<object>(initialSchema);
const values = ref({});
const renderer = ref<InstanceType<typeof FormRenderer>>();
</script>

<template>
  <FormBuilder v-model:schema="schema" style="height: 600px" />
  <FormRenderer ref="renderer" :schema="schema" v-model:values="values" hide-submit @submit="({ values }) => save(values)" />
  <button @click="renderer?.submit()">Simpan</button>
</template>
```

- `FormRenderer`: props `schema`, `values`, `disabled`, `hideSubmit`, `submitLabel`, `customControls`; event `change`,
  `submit`, `invalid`, `schema-error`, `update:values`.
- `FormBuilder`: prop `schema`; event `change`, `select`, `schema-error`, `update:schema`. **`update:schema` hanya
  dikirim bila skema valid**, jadi `v-model:schema` aman dipakai untuk menyimpan; event `change` tetap mengirim
  semuanya beserta flag `valid`.
- Perubahan di dalam objek `schema` yang sama tidak terdeteksi; ganti dengan objek baru untuk memuat skema lain.

## Validasi di server

`@form-builder/core` tidak bergantung pada DOM, jadi validasi yang sama bisa dijalankan di server. **Selalu
validasi ulang di server**: validasi di browser hanya untuk kenyamanan pengguna.

```ts
import { parseFormDefinition, validateValues } from '@form-builder/core';

const parsed = parseFormDefinition(skemaDariDatabase);
if (!parsed.success) throw new Error(parsed.issues.map((i) => i.message).join('; '));

const hasil = validateValues(parsed.data, isianPengguna);
if (!hasil.valid) return { status: 422, errors: hasil.errors };
simpan(hasil.values);   // nilai bersih, tanpa field yang tersembunyi
```

## Tema

Atur variabel CSS pada elemennya; nilai dari halaman host menimpa bawaan library, dan berlaku sama untuk builder,
renderer, dan hasil cetak.

```css
fb-renderer, fb-builder {
  --fb-color-primary: #0f766e;
  --fb-radius: 4px;
  --fb-font-size: 15px;
}
```

| Variabel | Bawaan | Keterangan |
| --- | --- | --- |
| `--fb-font` | `system-ui, …` | Jenis huruf |
| `--fb-font-size` | `14px` | Ukuran huruf dasar |
| `--fb-line-height` | `1.5` | Tinggi baris |
| `--fb-color-text` | `#1f2937` | Warna teks |
| `--fb-color-muted` | `#6b7280` | Teks sekunder (deskripsi) |
| `--fb-color-border` | `#d1d5db` | Garis tepi |
| `--fb-color-bg` | `#ffffff` | Latar |
| `--fb-color-bg-subtle` | `#f9fafb` | Latar kontrol nonaktif |
| `--fb-color-primary` | `#2563eb` | Warna aksen (tombol utama, fokus) |
| `--fb-color-primary-text` | `#ffffff` | Teks di atas warna aksen |
| `--fb-color-danger` | `#dc2626` | Error dan tanda wajib |
| `--fb-radius` | `6px` | Sudut membulat |
| `--fb-gap` | `16px` | Jarak antar field |
| `--fb-control-height` | `36px` | Tinggi kontrol |

Variabel dibaca dari elemen pembungkus. Hasil cetak (`printForm`) berjalan di dokumen iframe terpisah sehingga memakai
nilai bawaan.

### Field kustom (lanjutan)

Tipe field berawalan `x-` ditampilkan lewat `customControls`: objek yang memetakan nama tipe ke **komponen
Preact** (`ControlProps`: `field`, `id`, `value`, `onChange`, `disabled`, `readOnly`, `invalid`, ...). Pengganti
bawaan juga bisa dipasang dengan menimpa tipe standar. Tanpa control, field `x-...` tampil sebagai
"tipe belum didukung". Komponen harus berupa komponen Preact, bukan komponen React atau Vue.

## Pengembangan

Alat dikelola dengan [mise](https://mise.jdx.dev) (`mise.toml`: node, pnpm, playwright). Jalankan perintah lewat
`mise exec --`.

```sh
mise exec -- pnpm install
mise exec -- pnpm test         # vitest (happy-dom)
mise exec -- pnpm typecheck    # tsc di semua paket, termasuk berkas tes
mise exec -- pnpm build        # semua paket → packages/*/dist
mise run browsers              # unduh Chromium untuk Playwright
mise exec -- pnpm test:e2e     # tes di Chromium: kesamaan tampilan, isolasi, dan berkas .min.js (jalankan build dulu)
```

Halaman demo untuk dicoba di browser: `node_modules/.bin/vite --config e2e/vite.config.ts` lalu buka
`http://127.0.0.1:4173/` (renderer dan print berdampingan) atau `/builder.html` (builder). Contoh embed HTML polos:
build semua paket, jalankan `python3 -m http.server` dari root repo, lalu buka `/examples/plain-html/`
(tidak bisa lewat `file://`).

Struktur:

```
packages/core        skema, validasi, kondisi, operasi penyuntingan (tanpa DOM)
packages/ui-shared   lapisan tampilan bersama + stylesheet tunggal
packages/renderer    <fb-renderer>
packages/print       cetak / PDF
packages/builder     <fb-builder>
packages/react|vue   pembungkus framework
e2e/                 halaman demo dan harness uji
examples/            contoh embed
```

## Keputusan desain

- **Library saja, tanpa backend:** builder hanya menghasilkan JSON; menyimpannya adalah urusan host.
- **Web Component + Shadow DOM** dengan pembungkus tipis per framework: satu implementasi untuk HTML polos, React,
  dan Vue, dengan isolasi gaya yang sesungguhnya.
- **Preact di-bundle di setiap paket**, supaya tidak bentrok dengan versi framework di host (harganya ukuran bundle).
- **Cetak lewat dialog cetak browser**, bukan unduhan PDF langsung: PDF yang dihasilkan berisi teks asli (bisa
  dipilih dan dicari), tanpa server dan tanpa pustaka rasterisasi.
- **Drag-drop HTML5 bawaan browser**, tanpa dependensi. Pustaka drag-drop yang ditinjau (Pragmatic drag-and-drop)
  tidak menangani Shadow DOM di kodenya, sehingga berisiko di dalam builder; ini penilaian dari kode, belum dicoba.
- **Teks antarmuka dipisah ke berkas strings**, sehingga terjemahan bisa ditambahkan tanpa mengubah komponen.

## Batasan yang perlu diketahui

- Teks antarmuka hanya Bahasa Indonesia (belum ada pilihan bahasa).
- Halaman dengan CSP ketat (tanpa `unsafe-eval`): library tidak memakai `eval`, tetapi Zod menguji `new Function` sekali
  untuk mempercepat parsing. Bila diblokir ia jatuh ke jalur biasa dan tetap berfungsi, namun pengujiannya bisa
  tercatat sebagai pelanggaran CSP. Belum diuji di halaman ber-CSP sungguhan.
- Pembungkus React dan Vue baru dites dengan React 19 dan Vue 3.5; versi lain dalam rentang peer dependency
  (React 18, Vue 3.4) seharusnya jalan tetapi belum diuji.
- Font memakai tumpukan font sistem (tidak di-bundle), jadi tampilan bisa sedikit berbeda antar OS. Atur `--fb-font`
  bila perlu huruf yang pasti sama.
- Tampilan kertas adalah satu lembar yang memanjang mengikuti isi, bukan halaman-halaman terpisah: penanda batas
  halaman belum ada. Pemenggalan halaman baru terjadi saat dicetak.
- Zoom memakai properti CSS `zoom`. Teruji di Chromium; belum diuji di Firefox dan Safari.
- Drag-drop memakai HTML5 bawaan browser: tidak jalan di layar sentuh (gunakan klik palet dan tombol di toolbar
  field). Kolom `repeater` diatur lewat panel properti, bukan diseret.
- Kondisi bersarang atau memakai `not` tampil baca-saja di builder (hanya bisa dihapus); kondisi sederhana dan
  grup `and`/`or` satu tingkat bisa disunting.
- Opsi yang sudah dihapus tetapi masih dirujuk kondisi ditandai "(tidak ada)", tidak diperbaiki otomatis.
- Setiap paket membawa dependensinya sendiri (Preact, Zod) demi isolasi, sehingga memakai beberapa paket sekaligus
  menambah ukuran halaman. Ukuran kira-kira: renderer ±167 kB (gzip ±42), print ±162 kB (±41), builder ±231 kB (±58).
- Hasil cetak memakai dialog cetak browser; tidak ada unduhan PDF langsung.
- `<form method="post">` bawaan browser tidak mengirim isi `<fb-renderer>` (Shadow DOM); kirim lewat `fb-submit` dan
  `fetch`. Dukungan atribut `name` agar elemen ikut terkirim oleh form native belum ada.
- Berkas `.min.js` hanya berbentuk ES module (target ES2022); belum ada bentuk IIFE untuk `<script>` biasa atau browser lama.
- Tes visual hanya berjalan di Chromium (renderer vs print, dan builder vs renderer pada satu skema contoh); Firefox/Safari belum diuji.
