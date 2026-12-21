# AGENTS.md

Panduan untuk agen AI (dan kontributor) yang bekerja di repo ini. Gambaran produk dan API ada di `README.md`;
berkas ini berisi hal yang perlu diketahui sebelum mengubah kode.

## Tujuan proyek

Library form builder yang bisa disematkan ke aplikasi host **tanpa merusak gaya atau skrip host**:
`core` (skema JSON, validasi, logika), `builder` (menghasilkan skema), `renderer` (menampilkan form),
`print` (hasil yang sama untuk dicetak/PDF). **Builder, renderer, dan print harus terlihat sama.**
Library saja, tanpa backend. Dipakai internal (belum dipublikasikan).

## Cara bekerja dengan pemilik repo

- **Berbahasa Indonesia**: percakapan, pesan commit, komentar kode, dan teks UI.
- **Pemilik repo yang melakukan `git commit` sendiri.** Jangan menjalankan `git commit`/`git push` kecuali diminta.
  Pola yang dipakai: `git add` hanya berkas untuk satu commit, berikan pesan commitnya, tunggu konfirmasi, lalu
  siapkan commit berikutnya. Pecah pekerjaan besar menjadi commit yang logis dan terpisah.
- Format pesan commit: `tipe(lingkup): deskripsi singkat`, mis. `feat(builder): ...`, `fix(builder): ...`,
  `docs: ...`. Lingkup memakai nama paket.
- **Jangan menjalankan atau menghentikan `mise run browsers`** (unduhan Chromium untuk Playwright): pemilik repo
  menjalankannya sendiri. Hentikan hanya proses yang Anda mulai sendiri (server sementara, dsb.).
- Distribusi paket (registry privat, git, atau `.tgz`) **belum diputuskan**; jangan menjalankan `npm publish`.

## Perintah

Alat dikelola oleh mise (`mise.toml`); jalankan lewat `mise exec --` bila `node`/`pnpm` tidak ada di PATH.

```sh
mise exec -- pnpm install
mise exec -- pnpm test         # vitest, semua paket (happy-dom)
mise exec -- pnpm typecheck    # tsc di setiap paket
mise exec -- pnpm build        # semua paket → packages/*/dist
mise exec -- pnpm test:e2e     # Playwright di Chromium sungguhan (kesamaan tampilan, isolasi, berkas .min.js)
```

**Selalu jalankan `typecheck`, bukan hanya `test` dan `build`**: tes dan build tidak memeriksa tipe berkas tes,
dan pernah ada galat tipe yang lolos karena itu (`typecheck` juga mencakup `e2e/`). Sebelum menyatakan pekerjaan selesai, jalankan ketiganya.

Demo di browser: `node_modules/.bin/vite --config e2e/vite.config.ts` → `http://127.0.0.1:4173/` (renderer vs print)
dan `/builder.html` (hanya builder; tes e2e memasang `<fb-renderer>` pembanding sendiri). Contoh embed: `examples/plain-html` (butuh `pnpm build`, lalu layani lewat HTTP, bukan `file://`).

## Struktur

```
packages/core        skema (Zod), parse/migrasi, validasi, kondisi, ops penyuntingan skema. TANPA DOM.
packages/ui-shared   FormView (lapisan tampilan bersama), PaperViewer (lembar kertas + zoom), controls, stylesheet tunggal, helper Shadow DOM. private.
packages/renderer    FormRenderer (controller) + <fb-renderer>
packages/print       renderPrintDocument / printForm / createPrintPreview
packages/builder     FormBuilder (controller) + <fb-builder>
packages/react|vue   pembungkus tipis atas elemen custom
e2e/                 halaman demo (harness), tes Playwright, dan static-server.mjs (melayani build apa adanya, port 4174)
examples/            contoh embed (plain-html, server-rendered)
```

Paket workspace dibaca langsung dari **source** (`tsconfig.base.json` `paths` dan alias Vite/Vitest
`^@form-builder\/([^/]+)$`), jadi tes tidak membutuhkan build.

## Prinsip desain (jangan dilanggar tanpa alasan kuat)

1. **Satu lapisan tampilan.** Renderer (edit), print (`readOnly`), dan builder (`design` + `fieldWrapper`) semuanya
   memakai `FormView` dan satu stylesheet `formCss` dari `ui-shared`; ketiganya juga tampil di `PaperViewer` yang sama
   (lembar kertas `.fb-sheet` + toolbar zoom, gaya `viewerCss`). Perubahan tampilan dilakukan di sana, bukan
   dengan menduplikasi markup di paket lain. `parity.test.tsx` menjaga kesamaan struktur edit vs baca-saja.
2. **Isolasi.** Setiap elemen merender di Shadow DOM dengan `:host { all: initial }`; tema lewat variabel
   `--fb-*`. Jangan menambahkan gaya global atau bergantung pada CSS host. Setiap paket membawa Preact sendiri
   (di-bundle) agar tidak bentrok dengan framework host.
3. **`core` murni dan tanpa DOM.** Operasi skema bersifat *immutable* dan murni (`ops.ts`), melempar `FormOpError`
   untuk operasi tidak sah. Kondisi dievaluasi tanpa `eval`. Skema berversi (`SCHEMA_VERSION`); ubah bentuk skema
   berarti menambah migrasi di `parse.ts`.
4. **Skema yang dihasilkan builder harus selalu valid** (`parseFormDefinition` sukses) kecuali sedang disunting;
   `fb-change` membawa flag `valid`, dan host tidak boleh menyimpan skema `valid: false`.
5. **Teks UI dipisah** ke berkas strings (`core/messages.ts`, `ui-shared/strings.ts`, `builder/strings.ts`) agar
   i18n mudah ditambahkan. Jangan menanam teks UI di komponen.
6. Event kustom selalu `bubbles` dan `composed` (`fb-*`).

## Konvensi kode

- TypeScript `strict` (juga `noUncheckedIndexedAccess`, `verbatimModuleSyntax`); impor relatif memakai ekstensi `.js`.
- Preact JSX (`jsxImportSource: preact`) di `ui-shared`, `renderer`, `print`, `builder`. Pembungkus React/Vue
  memakai `createElement`/`h` tanpa JSX.
- **Pola controller** (`FormRenderer`, `FormBuilder`): kelas memegang state dan memanggil `render()` Preact secara
  sinkron. Hook (`useState`) hanya untuk state lokal panel (draf isian); itu merender ulang secara **asinkron**,
  jadi tes yang menyentuhnya perlu `await flush()` (`setTimeout(0)`).
- Tes: Vitest. Tes DOM memakai `// @vitest-environment happy-dom` di baris pertama berkas; tes `core` berjalan di
  node. Berkas tes berdampingan dengan source (`*.test.ts(x)`).
- Gaya: CSS biasa dengan custom properties (tanpa preprocessor/Tailwind). Komentar kode berbahasa Indonesia dan
  menjelaskan *mengapa*, bukan *apa*.

## Jebakan yang sudah pernah terjadi

- **happy-dom bukan browser.** Drag-drop, ukuran/tata letak, dan perilaku native perlu dicek di Chromium sungguhan.
  Browser Playwright ada di `~/.cache/ms-playwright`. Bila unduhan belum lengkap (mis. varian *headless shell*
  hilang), isi `CHROMIUM_PATH` dengan path binary Chromium penuh.
- `FieldAddress` = `string` untuk field tingkat-atas (termasuk di dalam `section`), `{ id, parent }` untuk kolom
  `repeater`. Id kolom menutupi id field tingkat-atas dengan nama sama di dalam kondisi kolom itu; `ops.ts`
  (`moveField`, `renameField`) menangani cakupan ini. Jangan menulis ulang kondisi tanpa melewati `ops`.
- Preact `render()` menghapus anak yang sudah ada di mount; UI dirender ke `div.fb-root` di dalam shadow root.
- **`sideEffects` di `package.json` membuat impor `./register.js` dibuang saat bundling** (hanya `dist/register.js` yang
  ditandai berefek samping). Entry `src/min.ts` karena itu memanggil `defineRenderer()`/`defineBuilder()` secara
  eksplisit. Ini pernah membuat berkas `.min.js` tidak mendaftarkan elemen; `e2e/min.spec.ts` menangkapnya.
- `ui-shared` bersifat `private` dan di-bundle ke paket lain. **`renderer`/`builder`/`print` belum bisa di-`pnpm pack`**
  (dependensi ke paket private) dan file `.d.ts`-nya masih merujuk paket internal. Perapian ini tertunda sampai cara
  distribusi diputuskan.
- **Kertas disimpan di skema** (`page`: `paper`, `orientation`, `marginMm`; opsional, bawaan A4/15 mm), bukan di opsi
  builder, karena builder hanya menghasilkan JSON dan renderer/print harus menampilkan kertas yang sama. Daftar
  kertas (`PAPER_SIZES`, mm) ada di `core/paper.ts`; opsi `paper`/`orientation`/`marginMm` pada print menimpa skema. `paper` pada skema sengaja `string`, bukan enum:
  id yang tidak dikenal jatuh ke A4 lewat `findPaper` (skema tidak ditolak dan tidak ditulis ulang).
- **Zoom memakai CSS `zoom` pada lembar, bukan `transform`**, supaya tata letak dan area gulir ikut berubah dan isi
  tetap dihitung pada lebar kertas (pemenggalan baris sama di semua zoom). Tes e2e membuktikan hit-test drag-drop
  builder tetap benar pada 50% dan 150%. Mode `'fit'` (bawaan) hanya mengecil, tidak pernah membesar; lajur gulir
  dibuat `scrollbar-gutter: stable` agar "pas lebar" tidak berayun saat scrollbar muncul. Zoom milik builder
  (state controller, bukan riwayat undo) dan diteruskan ke renderer di mode pratinjau.
- Memuat skema ke builder (`el.schema = ...`) menyetel ulang riwayat undo dan seleksi; pembungkus React/Vue
  mengabaikan skema yang berasal dari event builder sendiri (objek yang sama) untuk menghindarinya.

## Keputusan dan alasannya

Jangan membalik keputusan ini tanpa membahasnya dengan pemilik repo; alasannya tercatat agar tidak diperdebatkan ulang.

- **Hanya library, tanpa backend.** Builder cuma menghasilkan JSON dan host yang menyimpannya. Menjaga cakupan kecil dan
  tidak memaksakan penyimpanan/otentikasi pada host.
- **Web Component + Shadow DOM, dengan pembungkus tipis per framework.** Satu implementasi yang jalan di HTML polos,
  React, dan Vue, sambil memberi isolasi gaya yang sesungguhnya. Pembungkus sengaja hanya meneruskan props dan event.
- **Preact di-bundle di setiap paket** (bukan peer dependency). Supaya tidak bentrok dengan versi framework di host.
  Harganya ukuran: memakai beberapa paket sekaligus menduplikasi Preact dan Zod.
- **Zod untuk skema; evaluator kondisi buatan sendiri tanpa `eval`.** Validasi skema yang ketat, dan skema bisa dipakai
  ulang di server lewat `@form-builder/core`. Catatan CSP (dibaca dari kode Zod 4.6.7, belum diuji di halaman ber-CSP):
  Zod memakai `new Function` untuk mempercepat parsing bila diizinkan. Ia menguji dulu dengan `try/catch` dan jatuh ke
  jalur biasa bila diblokir, jadi tetap jalan, tetapi pada CSP ketat (tanpa `unsafe-eval`) pengujian itu bisa tercatat
  sebagai pelanggaran CSP. Opsi `jitless` mematikannya; belum diatur di repo ini (lihat peta jalan).
- **Cetak lewat `window.print()` di iframe tersembunyi**, bukan unduhan PDF langsung (html2canvas + jsPDF). Pendekatan
  itu menggambar halaman menjadi gambar (teks tidak bisa dipilih dan bisa buram) dan menambah dependensi besar. Teruji:
  PDF dari Chromium untuk dokumen print kita berisi teks yang bisa diekstrak (`pdftotext`) dengan font tertanam, ukuran
  A4. Yang tidak teruji: dialog cetak itu sendiri (tidak bisa dijalankan tanpa kepala), dan jalur html2canvas/jsPDF
  (tidak dicoba; sifat rasterisasinya adalah pengetahuan umum).
- **Drag-drop memakai HTML5 bawaan browser**, bukan Pragmatic drag-and-drop. Ini penilaian dari kode pustaka
  (`@atlaskit/pragmatic-drag-and-drop` 4.0.2), **bukan hasil uji di builder**: ia memasang listener di `window`,
  melakukan hit-test dengan `elementsFromPoint`, dan tidak punya penanganan Shadow DOM (tidak ada `composedPath`,
  `shadowRoot`, atau `getRootNode`). Event dan hit-test tingkat dokumen tidak menembus shadow root dan menunjuk ke
  elemen host, sedangkan builder hidup seluruhnya di dalam shadow root. Tanpa dependensi juga. Untuk sentuhan dan
  keyboard, klik palet dan tombol toolbar tetap tersedia. Drag-drop bawaan kita teruji di Chromium (Playwright).
- **Pola controller, bukan hook, untuk state global** (`FormRenderer`, `FormBuilder`): state ada di kelas biasa yang
  memanggil `render()` Preact sinkron, sehingga bisa dites dan dipakai tanpa Web Component.
- **Berkas `.min.js` tunggal per produk sebagai jalur distribusi utama** (renderer, builder, print; `dist/min/`),
  karena host kebanyakan halaman server-rendered biasa dan hanya sedikit yang memakai bundler. Skema dikirim server
  lewat **atribut** `schema` (bukan blok JSON terpisah) agar fleksibel dan tanpa JavaScript tambahan. Tarball untuk
  aplikasi ber-bundler menyusul. Berkas hanya berbentuk ES module (target ES2022); tidak ada objek global.
- **Teks UI hanya Bahasa Indonesia, tetapi dipisah ke berkas strings** agar i18n mudah ditambahkan nanti.
- **Operasi skema murni dan immutable di `core`** (`ops.ts`), dipakai builder dan bisa dites tanpa DOM; builder tidak
  mengubah skema dengan cara lain.

Dari rencana awal yang **tidak dikerjakan** (sengaja atau belum):

- **Font tidak di-bundle.** Rencana awal menyebut font bawaan agar hasil konsisten; saat ini memakai tumpukan font
  sistem (`--fb-font`). Akibatnya tampilan bisa sedikit berbeda antar OS (di mesin ini PDF memakai Liberation Sans
  sebagai pengganti). Host bisa menimpa `--fb-font`. Tes visual berjalan di satu mesin sehingga tidak menangkap
  perbedaan ini.
- **Tidak ada unduhan PDF langsung** (lihat alasan di atas).

## Status dan yang belum dikerjakan

Selesai: core, ui-shared, renderer, print, builder (palet, kanvas, panel, editor opsi dan kondisi, undo/redo,
pratinjau, impor/ekspor JSON, drag-drop), pembungkus React dan Vue, contoh HTML polos, README utama dan README per paket.

Tes e2e (`e2e/parity.spec.ts`) membandingkan posisi/lebar blok renderer vs print dalam toleransi 1,5px dan memeriksa
isolasi. `playwright.config.ts` memakai browser dari `mise run browsers` (atau `CHROMIUM_PATH`) dan memakai ulang dev
server di port 4175 bila sudah berjalan (demo di 4173 sengaja dipisah agar `pnpm demo` dan `pnpm test:e2e` bisa jalan bersamaan;
server tes memakai `--bypass-lock` karena Vite menolak dua proses untuk proyek yang sama). Hasil/screenshot ada di `e2e/.results` (di-ignore). `e2e/builder-parity.spec.ts` membandingkan tinggi dan jarak blok kanvas builder vs renderer pada kertas dan zoom yang
sama. `e2e/viewer.spec.ts` memeriksa ukuran lembar dalam mm, zoom, "pas lebar", Ctrl+roda, pilihan kertas, dan
drag-drop pada zoom 50%/150%.

Peta jalan, berurutan menurut perkiraan kegunaannya:

1. Perapian paket untuk distribusi, **menunggu keputusan pemilik repo** (registry privat, git, atau `.tgz`):
   jadikan `@form-builder/core` dependensi nyata, pindahkan dependensi yang sudah di-bundle (`ui-shared`, `preact`)
   ke `devDependencies`, buat file `.d.ts` `renderer`/`builder`/`print` hanya merujuk `core` (salin tipe `ui-shared`
   yang dibutuhkan ke `dist`), lalu uji dengan memasang tarball hasil `pnpm pack` di proyek TypeScript sementara.
   Percobaan `rolldown-plugin-dts` gagal karena ikut menggabungkan tipe Zod (butuh build dua tahap per paket).
2. Menjalankan contoh React dan Vue sebagai aplikasi sungguhan (pembungkusnya baru dites di happy-dom).
3. Memperluas tes visual: lebih banyak skema (termasuk repeater dan kondisi), serta browser lain bila perlu.
4. Dukungan form native: atribut `name` pada `<fb-renderer>`/`<fb-builder>` (form-associated custom element) agar
   isinya ikut terkirim oleh `<form method="post">`. Sekarang host harus memakai `fb-submit` + `fetch`. Juga bentuk
   IIFE/target lebih rendah bila ada host dengan browser lama, dan penamaan berkas `.min.js` bernomor versi saat rilis.
5. Host dengan CSP ketat: pertimbangkan `z.config({ jitless: true })` di `core` agar Zod tidak menguji `new Function`
   (dan menguji perilakunya di halaman ber-CSP sungguhan). Uji juga pembungkus dengan React 18 dan Vue 3.4 (saat ini
   hanya React 19 dan Vue 3.5 yang dites, padahal peer dependency mengizinkan rentang lebih lebar).
6. Opsional: mengecilkan bundle (mis. `zod/mini`), membundel font, dan mendukung `customControls` dari komponen
   React/Vue (saat ini harus komponen Preact).

Batasan yang diketahui (juga di README): UI hanya Bahasa Indonesia; drag-drop tidak jalan di layar sentuh;
kondisi bersarang/`not` hanya baca-saja di builder; `NumberField.unit` tersimpan tetapi belum ditampilkan di renderer/print dan belum bisa diatur di builder;
`customControls` harus komponen Preact; tampilan kertas berupa satu lembar yang memanjang (tanpa penanda batas halaman,
pemenggalan baru terjadi saat dicetak).
