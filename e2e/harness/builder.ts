import { defineBuilder, type FbBuilderElement } from '@form-builder/builder';
import { defineRenderer, type FbRendererElement } from '@form-builder/renderer';

defineBuilder();
defineRenderer();

const builder = document.querySelector('fb-builder') as FbBuilderElement;
const preview = document.querySelector('fb-renderer') as FbRendererElement;
const json = document.getElementById('json')!;
const status = document.getElementById('status')!;

function show(schema: unknown, valid: boolean, issues: { path: string; message: string }[]) {
  json.textContent = JSON.stringify(schema, null, 2);
  status.textContent = valid ? '— valid' : `— TIDAK valid (${issues.map((i) => i.message).join('; ')})`;
  // Renderer hanya diperbarui bila skema valid.
  if (valid) preview.schema = schema;
}

builder.addEventListener('fb-change', (e) => {
  const { schema, valid, issues } = (e as CustomEvent).detail;
  show(schema, valid, issues);
});

builder.schema = {
  schemaVersion: 1,
  title: 'Formulir Contoh',
  description: 'Edit form ini di builder.',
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
show(builder.getSchema(), true, []);
