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
mise exec -- pnpm test:e2e     # Playwright di Chromium sungguhan (kesamaan renderer vs print, isolasi)
```

**Selalu jalankan `typecheck`, bukan hanya `test` dan `build`**: tes dan build tidak memeriksa tipe berkas tes,
dan pernah ada galat tipe yang lolos karena itu (`typecheck` juga mencakup `e2e/`). Sebelum menyatakan pekerjaan selesai, jalankan ketiganya.

Demo di browser: `node_modules/.bin/vite --config e2e/vite.config.ts` → `http://127.0.0.1:4173/` (renderer vs print)
dan `/builder.html`. Contoh embed: `examples/plain-html` (butuh `pnpm build`, lalu layani lewat HTTP, bukan `file://`).

## Struktur

```
packages/core        skema (Zod), parse/migrasi, validasi, kondisi, ops penyuntingan skema. TANPA DOM.
packages/ui-shared   FormView (lapisan tampilan bersama), controls, stylesheet tunggal, helper Shadow DOM. private.
packages/renderer    FormRenderer (controller) + <fb-renderer>
packages/print       renderPrintDocument / printForm / createPrintPreview
packages/builder     FormBuilder (controller) + <fb-builder>
packages/react|vue   pembungkus tipis atas elemen custom
e2e/                 halaman demo (harness) untuk dilihat manual atau diuji
examples/            contoh embed
```

Paket workspace dibaca langsung dari **source** (`tsconfig.base.json` `paths` dan alias Vite/Vitest
`^@form-builder\/([^/]+)$`), jadi tes tidak membutuhkan build.

## Prinsip desain (jangan dilanggar tanpa alasan kuat)

1. **Satu lapisan tampilan.** Renderer (edit), print (`readOnly`), dan builder (`design` + `fieldWrapper`) semuanya
   memakai `FormView` dan satu stylesheet `formCss` dari `ui-shared`. Perubahan tampilan dilakukan di sana, bukan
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
- `ui-shared` bersifat `private` dan di-bundle ke paket lain. **`renderer`/`builder`/`print` belum bisa di-`pnpm pack`**
  (dependensi ke paket private) dan file `.d.ts`-nya masih merujuk paket internal. Perapian ini tertunda sampai cara
  distribusi diputuskan.
- Memuat skema ke builder (`el.schema = ...`) menyetel ulang riwayat undo dan seleksi; pembungkus React/Vue
  mengabaikan skema yang berasal dari event builder sendiri (objek yang sama) untuk menghindarinya.

## Status dan yang belum dikerjakan

Selesai: core, ui-shared, renderer, print, builder (palet, kanvas, panel, editor opsi dan kondisi, undo/redo,
pratinjau, impor/ekspor JSON, drag-drop), pembungkus React dan Vue, contoh HTML polos, README.

Tes e2e (`e2e/parity.spec.ts`) membandingkan posisi/lebar blok renderer vs print dalam toleransi 1,5px dan memeriksa
isolasi. `playwright.config.ts` memakai browser dari `mise run browsers` (atau `CHROMIUM_PATH`) dan memakai ulang dev
server di port 4173 bila sudah berjalan. Hasil/screenshot ada di `e2e/.results` (di-ignore). `e2e/builder-parity.spec.ts` membandingkan tinggi dan jarak blok kanvas builder vs renderer pada lebar konten yang
sama.

Tertunda: perapian paket untuk distribusi (lihat di atas), contoh aplikasi React dan Vue yang dijalankan sungguhan,
dan README per paket.

Batasan yang diketahui (juga di README): UI hanya Bahasa Indonesia; drag-drop tidak jalan di layar sentuh;
kondisi bersarang/`not` hanya baca-saja di builder; `NumberField.unit` tersimpan tetapi belum ditampilkan;
`customControls` harus komponen Preact.
