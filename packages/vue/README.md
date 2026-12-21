# @form-builder/vue

Pembungkus tipis Vue 3 untuk `<fb-renderer>` dan `<fb-builder>`. Dokumentasi lengkap ada di
[README utama](../../README.md).

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { FormBuilder, FormRenderer } from '@form-builder/vue';

const schema = ref<object>(awal);
const values = ref({});
const renderer = ref<InstanceType<typeof FormRenderer>>();
</script>

<template>
  <FormBuilder v-model:schema="schema" style="height: 600px" />
  <FormRenderer ref="renderer" :schema="schema" v-model:values="values" hide-submit @submit="({ values }) => simpan(values)" />
  <button @click="renderer?.submit()">Simpan</button>
</template>
```

## API

- **`FormRenderer`:** props `schema`, `values`, `disabled`, `hideSubmit`, `submitLabel`, `customControls`; event `change`,
  `submit`, `invalid`, `schema-error`, `update:values`. Metode lewat ref: `validate()`, `submit()`, `reset()`,
  `getValues()`, `element`.
- **`FormBuilder`:** prop `schema`; event `change`, `select`, `schema-error`, `update:schema`. Metode lewat ref:
  `getSchema()`, `undo()`, `redo()`, `element`.

## Catatan

- **`update:schema` hanya dikirim bila skema valid**, sehingga `v-model:schema` aman untuk menyimpan. Event `change`
  tetap mengirim semuanya beserta flag `valid`.
- Perubahan di dalam objek `schema` yang sama tidak terdeteksi; ganti dengan objek baru untuk memuat skema lain.
- Skema yang berasal dari builder sendiri (objek yang sama) diabaikan saat kembali lewat props, supaya riwayat undo
  tidak terhapus.
- Dites dengan Vue 3.5; Vue 3.4 diizinkan oleh peer dependency tetapi belum diuji.
- `customControls` harus berupa komponen **Preact**, bukan komponen Vue.
- Butuh `@form-builder/renderer` dan `@form-builder/builder` (dependensi paket ini).
