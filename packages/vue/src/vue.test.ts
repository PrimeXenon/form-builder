// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormBuilder, FormRenderer } from './index.js';

const schema = {
  schemaVersion: 1,
  title: 'Form',
  fields: [
    { type: 'text', id: 'nama', label: 'Nama', required: true },
    { type: 'checkbox', id: 'lanjut', label: 'Lanjut' },
  ],
};

let app: App | undefined;
let host: HTMLElement | undefined;
function mount(component: any) {
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(component);
  return app.mount(host) as any;
}
afterEach(() => {
  app?.unmount();
  host?.remove();
  app = host = undefined;
});

const shadow = (selector: string, tag = 'fb-renderer') =>
  host!.querySelector(tag)!.shadowRoot!.querySelector<HTMLInputElement>(selector);
const type = async (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
};

describe('FormRenderer (Vue)', () => {
  it('merender skema, nilai awal, disabled, dan submitLabel', async () => {
    mount({ render: () => h(FormRenderer, { schema, values: { nama: 'Budi' }, disabled: true, submitLabel: 'Simpan' }) });
    await nextTick();
    expect(shadow('#fb-nama')!.value).toBe('Budi');
    expect(shadow('#fb-nama')!.disabled).toBe(true);
    expect(shadow('button[type="submit"]')!.textContent).toBe('Simpan');
  });

  it('prop reaktif: hideSubmit dan disabled mengikuti perubahan', async () => {
    const hide = ref(false);
    mount({ render: () => h(FormRenderer, { schema, hideSubmit: hide.value, disabled: hide.value }) });
    await nextTick();
    expect(shadow('button[type="submit"]')).not.toBeNull();
    hide.value = true;
    await nextTick();
    expect(shadow('button[type="submit"]')).toBeNull();
    expect(shadow('#fb-nama')!.disabled).toBe(true);
  });

  it('event change/submit/invalid dan metode lewat ref', async () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    const onInvalid = vi.fn();
    const comp = mount({
      render: () => h(FormRenderer, { ref: 'r', schema, hideSubmit: true, onChange, onSubmit, onInvalid }),
    });
    await nextTick();
    const r = comp.$refs.r;
    r.submit();
    expect(onInvalid).toHaveBeenCalledWith({ errors: { nama: 'Wajib diisi' } });
    await type(shadow('#fb-nama')!, 'Budi');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ values: { nama: 'Budi' } }));
    expect(r.getValues()).toEqual({ nama: 'Budi' });
    r.submit();
    expect(onSubmit).toHaveBeenCalledWith({ values: { nama: 'Budi' } });
    expect(r.element).toBe(host!.querySelector('fb-renderer'));
  });

  it('v-model:values: dua arah tanpa memuat ulang gema sendiri', async () => {
    const values = ref<Record<string, unknown>>({});
    mount({
      render: () => h(FormRenderer, { schema, values: values.value as any, 'onUpdate:values': (v: any) => (values.value = v) }),
    });
    await nextTick();
    await type(shadow('#fb-nama')!, 'Ani');
    expect(values.value).toEqual({ nama: 'Ani' });
    values.value = { nama: 'Dari luar' };
    await nextTick();
    expect(shadow('#fb-nama')!.value).toBe('Dari luar');
  });

  it('schema-error untuk skema rusak, dan mengganti skema memuat ulang', async () => {
    const onSchemaError = vi.fn();
    const current = ref<object>({ schemaVersion: 99, title: 'x', fields: [] });
    mount({ render: () => h(FormRenderer, { schema: current.value, 'onSchema-error': onSchemaError }) });
    await nextTick();
    expect(onSchemaError).toHaveBeenCalled();
    current.value = schema;
    await nextTick();
    expect(shadow('#fb-nama')).not.toBeNull();
  });
});

describe('FormBuilder (Vue)', () => {
  const click = (selector: string) =>
    host!.querySelector('fb-builder')!.shadowRoot!.querySelector<HTMLElement>(selector)!.click();

  it('memuat skema, mengirim change dan update:schema', async () => {
    const onChange = vi.fn();
    const onUpdate = vi.fn();
    const comp = mount({
      render: () => h(FormBuilder, { ref: 'b', schema, onChange, 'onUpdate:schema': onUpdate }),
    });
    await nextTick();
    expect(comp.$refs.b.getSchema().fields.map((f: any) => f.id)).toEqual(['nama', 'lanjut']);
    click('.fbb-palette-item[data-type="date"]');
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ valid: true }));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('update:schema tidak dikirim bila skema belum valid', async () => {
    const onChange = vi.fn();
    const onUpdate = vi.fn();
    mount({ render: () => h(FormBuilder, { schema, onChange, 'onUpdate:schema': onUpdate }) });
    await nextTick();
    click('.fbb-hit');
    const regex = host!.querySelector('fb-builder')!.shadowRoot!.querySelector<HTMLInputElement>('#fbp-pattern')!;
    regex.value = '(';
    regex.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ valid: false }));
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('v-model:schema: skema balikan tidak menyetel ulang riwayat undo', async () => {
    const model = ref<object>(schema);
    const comp = mount({
      render: () => h(FormBuilder, { ref: 'b', schema: model.value, 'onUpdate:schema': (s: object) => (model.value = s) }),
    });
    await nextTick();
    click('.fbb-palette-item[data-type="date"]');
    await nextTick();
    comp.$refs.b.undo();
    expect(comp.$refs.b.getSchema().fields.map((f: any) => f.id)).toEqual(['nama', 'lanjut']);
  });

  it('skema baru dari luar dimuat; select dan schema-error diteruskan', async () => {
    const onSelect = vi.fn();
    const onSchemaError = vi.fn();
    const current = ref<object>(schema);
    const comp = mount(
      defineComponent({
        render: () => h(FormBuilder, { ref: 'b', schema: current.value, onSelect, 'onSchema-error': onSchemaError }),
      }),
    );
    await nextTick();
    click('.fbb-hit');
    expect(onSelect).toHaveBeenCalledWith({ address: 'nama' });
    current.value = { ...schema, fields: [] };
    await nextTick();
    expect(comp.$refs.b.getSchema().fields).toEqual([]);
    current.value = { schemaVersion: 99, title: '', fields: [] };
    await nextTick();
    expect(onSchemaError).toHaveBeenCalled();
  });
});
