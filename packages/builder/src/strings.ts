/** Teks UI builder (Bahasa Indonesia). */
export const strings = {
  palette: 'Tambah field',
  paletteFields: 'Isian',
  paletteLayout: 'Tata letak',
  types: {
    text: 'Teks',
    number: 'Angka',
    date: 'Tanggal',
    select: 'Pilihan',
    checkbox: 'Kotak centang',
    repeater: 'Tabel',
    section: 'Bagian',
  } as Record<string, string>,
  canvasEmpty: 'Form masih kosong. Klik tipe field di sebelah kiri untuk mulai.',
  selectField: (label: string) => `Pilih field ${label}`,
  moveUp: 'Naik',
  moveDown: 'Turun',
  duplicate: 'Gandakan',
  remove: 'Hapus',
  referencedBy: (n: number) => `Dirujuk kondisi ${n} field lain.`,
  confirmRemove: 'Hapus juga?',
  cancel: 'Batal',
  formSettings: 'Pengaturan form',
  fieldSettings: 'Pengaturan field',
  title: 'Judul form',
  description: 'Deskripsi',
  paper: 'Kertas',
  orientation: 'Orientasi',
  portrait: 'Tegak (portrait)',
  landscape: 'Mendatar (landscape)',
  margin: 'Margin (mm)',
  marginHint: 'Berlaku sama di kanvas, pratinjau, dan hasil cetak.',
  label: 'Label',
  id: 'ID',
  idHint: 'Dipakai sebagai kunci nilai. Huruf, angka, dan underscore.',
  required: 'Wajib diisi',
  placeholder: 'Placeholder',
  multiline: 'Beberapa baris',
  multiple: 'Boleh pilih lebih dari satu',
  integer: 'Hanya bilangan bulat',
  min: 'Minimum',
  max: 'Maksimum',
  minLength: 'Panjang minimum',
  maxLength: 'Panjang maksimum',
  pattern: 'Pola (regex)',
  minRows: 'Baris minimum',
  maxRows: 'Baris maksimum',
  columns: 'Kolom',
  addColumn: 'Tambah kolom',
  backToTable: 'Kembali ke tabel',
  columnOf: (table: string) => `Kolom dari tabel "${table}"`,
  options: 'Opsi',
  optionLabel: (n: number) => `Label opsi ${n}`,
  optionValue: (n: number) => `Nilai opsi ${n}`,
  addOption: 'Tambah opsi',
  conditions: 'Kondisi',
  showWhen: 'Tampilkan jika',
  requiredWhen: 'Wajib diisi jika',
  alwaysShown: 'Selalu tampil.',
  neverRequiredByRule: 'Tidak ada aturan khusus.',
  addCondition: 'Tambah kondisi',
  noCandidates: 'Belum ada field lain yang bisa dijadikan syarat.',
  combinatorLabel: 'Syarat yang harus dipenuhi',
  all: 'Semua syarat',
  any: 'Salah satu syarat',
  condField: 'Field',
  condOperator: 'Operator',
  condValue: 'Nilai',
  removeCondition: 'Hapus syarat',
  unavailableField: (id: string) => `Syarat merujuk ke "${id}" yang tidak bisa dipakai di sini.`,
  staleValue: (v: string) => `${v} (tidak ada)`,
  complexCondition: 'Kondisi ini memakai bentuk bersarang atau "bukan" yang belum bisa diedit di builder.',
  clearCondition: 'Hapus kondisi',
  undo: 'Urungkan',
  redo: 'Ulangi',
  modeEdit: 'Edit',
  modePreview: 'Pratinjau',
  modeLabel: 'Mode tampilan',
  json: 'JSON',
  jsonTitle: 'Skema JSON',
  jsonHint: 'Ubah isinya lalu klik Terapkan untuk memuat skema ini ke builder.',
  jsonApply: 'Terapkan',
  jsonCopy: 'Salin',
  jsonCopied: 'Tersalin',
  jsonDownload: 'Unduh',
  jsonOpenFile: 'Pilih file…',
  jsonClose: 'Tutup',
  jsonText: 'Isi JSON',
  previewHint: 'Pratinjau interaktif: coba isi dan kirim form untuk menguji validasi dan kondisi.',
  previewSubmitted: 'Form valid. Dalam pratinjau, data tidak dikirim ke mana pun.',
  issues: 'Masalah pada skema',
  schemaLoadFailed: 'Skema tidak bisa dibuka',
  untitled: 'Form tanpa judul',
};
/** Label operator kondisi, menyesuaikan tipe field. */
export function opLabel(fieldType: string, multiple: boolean, op: string): string {
  const isDate = fieldType === 'date';
  const table: Record<string, string> = {
    eq: 'sama dengan',
    neq: 'tidak sama dengan',
    gt: isDate ? 'setelah' : 'lebih dari',
    gte: isDate ? 'pada atau setelah' : 'minimal',
    lt: isDate ? 'sebelum' : 'kurang dari',
    lte: isDate ? 'pada atau sebelum' : 'maksimal',
    contains: fieldType === 'select' ? 'berisi' : 'mengandung',
    in: multiple ? 'berisi salah satu dari' : 'salah satu dari',
    empty: 'kosong',
    notEmpty: 'terisi',
  };
  if (fieldType === 'select' && !multiple) {
    table.eq = 'adalah';
    table.neq = 'bukan';
  }
  if (fieldType === 'checkbox') {
    table.eq = 'dicentang';
    table.neq = 'tidak dicentang';
  }
  if (fieldType === 'repeater') {
    table.empty = 'tidak ada baris';
    table.notEmpty = 'ada baris';
  }
  return table[op] ?? op;
}

export type BuilderStrings = typeof strings;
