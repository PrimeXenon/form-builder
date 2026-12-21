import { isBlank, type Values } from '@form-builder/core';

/** Salinan `values` dengan `key` diubah; nilai kosong ('' atau []) menghapus key. */
export function setValue(values: Values, key: string, value: unknown): Values {
  const next = { ...values };
  if (value === undefined || (value !== false && isBlank(value))) delete next[key];
  else next[key] = value;
  return next;
}
