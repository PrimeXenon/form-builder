/**
 * Semua teks yang dilihat pengguna ada di sini (Bahasa Indonesia),
 * supaya i18n mudah ditambahkan nanti.
 */
export const MESSAGES = {
  schema: {
    invalidInput: 'Skema form tidak valid',
    missingVersion: 'Skema tidak memiliki schemaVersion',
    unsupportedVersion: (v: unknown) => `Versi skema ${String(v)} tidak didukung`,
    invalidId: 'ID hanya boleh berisi huruf, angka, dan underscore, dan tidak diawali angka',
    duplicateId: (id: string) => `ID "${id}" dipakai lebih dari satu kali`,
    duplicateOption: (v: string) => `Nilai pilihan "${v}" dipakai lebih dari satu kali`,
    unknownField: (id: string) => `Kondisi merujuk ke field "${id}" yang tidak ditemukan`,
    invalidPattern: 'Pola regex tidak valid',
    invalidRange: 'Nilai minimum tidak boleh lebih besar dari maksimum',
  },
  value: {
    required: 'Wajib diisi',
    checkboxRequired: 'Wajib dicentang',
    notText: 'Harus berupa teks',
    minLength: (n: number) => `Minimal ${n} karakter`,
    maxLength: (n: number) => `Maksimal ${n} karakter`,
    pattern: 'Format tidak sesuai',
    notNumber: 'Harus berupa angka',
    notInteger: 'Harus berupa bilangan bulat',
    min: (n: number) => `Minimal ${n}`,
    max: (n: number) => `Maksimal ${n}`,
    notDate: 'Tanggal tidak valid (format YYYY-MM-DD)',
    minDate: (d: string) => `Tanggal paling awal ${d}`,
    maxDate: (d: string) => `Tanggal paling akhir ${d}`,
    invalidOption: 'Pilihan tidak valid',
    notBoolean: 'Harus berupa ya/tidak',
    notArray: 'Harus berupa daftar',
    notRow: 'Baris tidak valid',
    minRows: (n: number) => `Minimal ${n} baris`,
    maxRows: (n: number) => `Maksimal ${n} baris`,
  },
} as const;
