# @form-builder/core

Inti dari Form Builder: **skema JSON**, validasi, logika kondisi, dan operasi penyuntingan skema. Tidak
bergantung pada DOM, sehingga bisa dipakai di browser maupun di server (Node).

Dokumentasi lengkap, format skema, dan paket lain ada di [README utama](../../README.md).

## Pemakaian

```ts
import { parseFormDefinition, validateValues } from '@form-builder/core';

const parsed = parseFormDefinition(skemaMentah); // migrasi + validasi bentuk + pemeriksaan keutuhan
if (!parsed.success) throw new Error(parsed.issues.map((i) => `${i.path}: ${i.message}`).join('\n'));

const hasil = validateValues(parsed.data, isianPengguna);
// hasil.valid, hasil.errors (kunci = path field, mis. "barang.0.qty"), hasil.values (tanpa field tersembunyi)
```

Validasi di sisi klien hanya untuk kenyamanan pengguna; **validasi ulang di server** dengan fungsi yang sama.

## Yang diekspor

- **Skema dan tipe:** `FormDefinition`, `Field`, `Condition`, `Values`, `SCHEMA_VERSION`, skema Zod (`FormShapeSchema`, dst.).
- **Parse:** `parseFormDefinition(raw)` → `{ success, data }` atau `{ success: false, issues }`; `migrateDefinition`.
- **Validasi:** `validateValues(form, values, { registry? })`, `isFieldVisible`, `isFieldRequired`.
- **Kondisi:** `evaluateCondition` (tanpa `eval`), `collectConditionFields`, `isBlank`.
- **Registry tipe field:** `createDefaultRegistry`, `createRegistry` untuk menambah validator tipe `x-...`.
- **Operasi penyuntingan** (murni dan immutable; melempar `FormOpError` bila tidak sah): `createField`, `addField`,
  `removeField`, `moveField`, `canMoveField`, `shiftField`, `updateField`, `renameField`, `duplicateField`,
  `updateOption`, `findField`, `locateField`, `findReferences`, `pruneDanglingConditions`, `conditionCandidates`.
- **Model editor kondisi:** `operatorsFor`, `buildRule`, `defaultRule`, `toGroup`, `fromGroup`.
- **Pesan:** `MESSAGES` (teks kesalahan berbahasa Indonesia, terpisah dari logika).

## Catatan

- Skema berversi (`schemaVersion`). Perubahan bentuk skema berarti menambah langkah migrasi di `parse.ts`.
- Operasi penyuntingan menangani cakupan nama: di dalam kolom `repeater`, id kolom menutupi id field tingkat-atas yang
  sama. Ubah skema lewat operasi ini, bukan dengan menulis ulang kondisi manual.
- Bergantung pada `zod`.
