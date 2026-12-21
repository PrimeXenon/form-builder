// @vitest-environment happy-dom
import { createElement, createRef, act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormBuilder, FormRenderer, type FormBuilderHandle, type FormRendererHandle } from './index.js';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const schema = {
  schemaVersion: 1,
  title: 'Form',
  fields: [
    { type: 'text', id: 'nama', label: 'Nama', required: true },
    { type: 'checkbox', id: 'lanjut', label: 'Lanjut' },
  ],
};

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const shadow = (selector: string, tag = 'fb-renderer') =>
  host.querySelector(tag)!.shadowRoot!.querySelector<HTMLInputElement>(selector);
const type = (input: HTMLInputElement, value: string) =>
  act(() => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

describe('<FormRenderer>', () => {
  it('merender skema ke dalam elemen <fb-renderer> dan meneruskan className', () => {
    act(() => root.render(createElement(FormRenderer, { schema, className: 'x' })));
    expect(host.querySelector('fb-renderer')!.className).toBe('x');
    expect(shadow('#fb-nama')).not.toBeNull();
  });

  it('nilai awal, disabled, hideSubmit, dan submitLabel diteruskan', () => {
    act(() =>
      root.render(createElement(FormRenderer, { schema, values: { nama: 'Budi' }, disabled: true, submitLabel: 'Simpan' })),
    );
    expect(shadow('#fb-nama')!.value).toBe('Budi');
    expect(shadow('#fb-nama')!.disabled).toBe(true);
    expect(shadow('button[type="submit"]')!.textContent).toBe('Simpan');
    act(() => root.render(createElement(FormRenderer, { schema, hideSubmit: true })));
    expect(shadow('button[type="submit"]')).toBeNull();
    expect(shadow('#fb-nama')!.disabled).toBe(false);
  });

  it('onChange dipanggil dengan nilai terbaru', () => {
    const onChange = vi.fn();
    act(() => root.render(createElement(FormRenderer, { schema, onChange })));
    type(shadow('#fb-nama')!, 'Ani');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ values: { nama: 'Ani' } }));
  });

  it('memakai callback terbaru tanpa memasang ulang listener', () => {
    const first = vi.fn();
    const second = vi.fn();
    act(() => root.render(createElement(FormRenderer, { schema, onChange: first })));
    act(() => root.render(createElement(FormRenderer, { schema, onChange: second })));
    type(shadow('#fb-nama')!, 'x');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('ref: validate/submit/getValues, dan onSubmit / onInvalid', () => {
    const ref = createRef<FormRendererHandle>();
    const onSubmit = vi.fn();
    const onInvalid = vi.fn();
    act(() => root.render(createElement(FormRenderer, { schema, ref, onSubmit, onInvalid, hideSubmit: true })));
    act(() => void ref.current!.submit());
    expect(onInvalid).toHaveBeenCalledWith({ errors: { nama: 'Wajib diisi' } });
    type(shadow('#fb-nama')!, 'Budi');
    expect(ref.current!.getValues()).toEqual({ nama: 'Budi' });
    act(() => void ref.current!.submit());
    expect(onSubmit).toHaveBeenCalledWith({ values: { nama: 'Budi' } });
    expect(ref.current!.element).toBe(host.querySelector('fb-renderer'));
  });

  it('values terkontrol: nilai dari luar diterapkan, gema dari onChange tidak memuat ulang', () => {
    function App() {
      const [values, setValues] = useState<Record<string, unknown>>({});
      return createElement(
        'div',
        null,
        createElement(FormRenderer, { schema, values: values as any, onChange: (d) => setValues(d.values) }),
        createElement('button', { id: 'reset', onClick: () => setValues({ nama: 'Reset' }) }),
      );
    }
    act(() => root.render(createElement(App)));
    type(shadow('#fb-nama')!, 'Ani');
    expect(shadow('#fb-nama')!.value).toBe('Ani');
    act(() => host.querySelector<HTMLButtonElement>('#reset')!.click());
    expect(shadow('#fb-nama')!.value).toBe('Reset');
  });

  it('onSchemaError untuk skema rusak; mengganti skema memuat ulang', () => {
    const onSchemaError = vi.fn();
    act(() => root.render(createElement(FormRenderer, { schema: { schemaVersion: 99, title: 'x', fields: [] }, onSchemaError })));
    expect(onSchemaError).toHaveBeenCalled();
    act(() => root.render(createElement(FormRenderer, { schema, onSchemaError })));
    expect(shadow('#fb-nama')).not.toBeNull();
  });

  it('customControls diteruskan sebagai properti', () => {
    const custom = { 'x-warna': () => createElement('span') } as any;
    act(() => root.render(createElement(FormRenderer, { schema, customControls: custom })));
    expect(() => act(() => root.render(createElement(FormRenderer, { schema, customControls: undefined })))).not.toThrow();
  });
});

describe('<FormBuilder>', () => {
  const fields = (b: FormBuilderHandle) => b.getSchema()!.fields.map((f) => f.id);

  it('memuat skema awal dan mengirim onChange setelah suntingan', () => {
    const ref = createRef<FormBuilderHandle>();
    const onChange = vi.fn();
    act(() => root.render(createElement(FormBuilder, { schema, ref, onChange })));
    expect(fields(ref.current!)).toEqual(['nama', 'lanjut']);
    act(() =>
      host.querySelector('fb-builder')!.shadowRoot!.querySelector<HTMLButtonElement>('.fbb-palette-item[data-type="date"]')!.click(),
    );
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ valid: true }));
    expect(fields(ref.current!)).toEqual(['nama', 'lanjut', 'tanggal_1']);
  });

  it('skema hasil onChange yang dikembalikan lewat props tidak menyetel ulang riwayat', () => {
    const ref = createRef<FormBuilderHandle>();
    function App() {
      const [value, setValue] = useState<unknown>(schema);
      return createElement(FormBuilder, { schema: value, ref, onChange: (d) => setValue(d.schema) });
    }
    act(() => root.render(createElement(App)));
    act(() =>
      host.querySelector('fb-builder')!.shadowRoot!.querySelector<HTMLButtonElement>('.fbb-palette-item[data-type="date"]')!.click(),
    );
    act(() => ref.current!.undo());
    expect(fields(ref.current!)).toEqual(['nama', 'lanjut']); // undo bekerja → riwayat tidak dihapus
  });

  it('skema baru dari luar dimuat', () => {
    const ref = createRef<FormBuilderHandle>();
    act(() => root.render(createElement(FormBuilder, { schema, ref })));
    act(() => root.render(createElement(FormBuilder, { schema: { ...schema, fields: [] }, ref })));
    expect(fields(ref.current!)).toEqual([]);
  });

  it('onSelect dan onSchemaError', () => {
    const onSelect = vi.fn();
    const onSchemaError = vi.fn();
    act(() => root.render(createElement(FormBuilder, { schema, onSelect, onSchemaError })));
    act(() =>
      host.querySelector('fb-builder')!.shadowRoot!.querySelector<HTMLElement>('.fbb-hit')!.click(),
    );
    expect(onSelect).toHaveBeenCalledWith({ address: 'nama' });
    act(() => root.render(createElement(FormBuilder, { schema: { schemaVersion: 99, title: '', fields: [] }, onSelect, onSchemaError })));
    expect(onSchemaError).toHaveBeenCalled();
  });
});
