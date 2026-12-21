/** Teks UI (Bahasa Indonesia). Dipisah agar i18n mudah ditambahkan nanti. */
export interface Strings {
  selectPlaceholder: string;
  addRow: string;
  removeRow: (n: number) => string;
  rowActions: string;
  noRows: string;
  submit: string;
  requiredMark: string;
  unsupported: (type: string) => string;
  schemaErrorTitle: string;
  emptySection: string;
}

export const defaultStrings: Strings = {
  selectPlaceholder: 'Pilih...',
  addRow: 'Tambah baris',
  removeRow: (n) => `Hapus baris ${n}`,
  rowActions: 'Aksi',
  noRows: 'Belum ada baris.',
  submit: 'Kirim',
  requiredMark: 'wajib diisi',
  unsupported: (type) => `Tipe field "${type}" belum didukung.`,
  schemaErrorTitle: 'Skema form tidak valid',
  emptySection: 'Bagian kosong',
};
