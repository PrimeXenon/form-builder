# @form-builder/react

Pembungkus tipis React untuk `<fb-renderer>` dan `<fb-builder>`. Dokumentasi lengkap ada di
[README utama](../../README.md).

```tsx
import { useRef, useState } from 'react';
import { FormBuilder, FormRenderer, type FormRendererHandle } from '@form-builder/react';

function Editor() {
  const [schema, setSchema] = useState<unknown>(awal);
  return <FormBuilder style={{ height: 600 }} schema={schema} onChange={(d) => d.valid && setSchema(d.schema)} />;
}

function Isi({ schema }: { schema: unknown }) {
  const ref = useRef<FormRendererHandle>(null);
  return (
    <>
      <FormRenderer ref={ref} schema={schema} hideSubmit onSubmit={({ values }) => simpan(values)} />
      <button onClick={() => ref.current?.submit()}>Simpan</button>
    </>
  );
}
```

## Props

- **`FormRenderer`:** `schema`, `values`, `disabled`, `hideSubmit`, `submitLabel`, `customControls`, `onChange`,
  `onSubmit`, `onInvalid`, `onSchemaError`, `className`, `style`, `id`. Ref: `validate()`, `submit()`, `reset()`,
  `getValues()`, `element`.
- **`FormBuilder`:** `schema`, `onChange`, `onSelect`, `onSchemaError`, `className`, `style`, `id`. Ref: `getSchema()`,
  `undo()`, `redo()`, `element`.

## Catatan

- Ganti `schema` dengan **objek baru** untuk memuat skema lain; perubahan di dalam objek yang sama tidak terdeteksi.
- Skema yang berasal dari `onChange` builder dan dikembalikan apa adanya lewat props diabaikan, supaya riwayat undo
  tidak terhapus. Skema hasil `JSON.parse` dianggap skema baru dan menyetel ulang riwayat.
- `values` boleh dikendalikan: nilai dari `onChange` yang dikembalikan apa adanya tidak memuat ulang form.
- Dites dengan React 19; React 18 diizinkan oleh peer dependency tetapi belum diuji.
- `customControls` harus berupa komponen **Preact**, bukan komponen React.
- Butuh `@form-builder/renderer` dan `@form-builder/builder` (dependensi paket ini).
