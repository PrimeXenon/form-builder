/** Ubah label menjadi nilai opsi: huruf kecil, tanpa aksen, selain huruf/angka → underscore. */
export function slug(label: string, fallback = 'opsi'): string {
  return (
    label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || fallback
  );
}

/** `slug(label)`, ditambah `_2`, `_3`, ... bila sudah dipakai. */
export function uniqueSlug(label: string, taken: ReadonlySet<string>): string {
  const base = slug(label);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}
