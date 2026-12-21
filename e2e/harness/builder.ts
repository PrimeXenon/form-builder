import { defineBuilder, type FbBuilderElement } from '@form-builder/builder';
import { defineRenderer } from '@form-builder/renderer';

defineBuilder();
// Tidak dipakai halaman ini, tetapi tes e2e membuat <fb-renderer> di halaman yang sama untuk membandingkannya dengan builder.
defineRenderer();

const builder = document.querySelector('fb-builder') as FbBuilderElement;

builder.schema = {
  schemaVersion: 1,
  title: 'Formulir Contoh',
  description: 'Edit form ini di builder.',
  page: { paper: 'A4', orientation: 'portrait', marginMm: 15 },
  fields: [
    { type: 'text', id: 'nama', label: 'Nama lengkap', required: true },
    {
      type: 'section',
      id: 'kontak',
      label: 'Kontak',
      children: [{ type: 'text', id: 'email', label: 'Email' }],
    },
  ],
};
