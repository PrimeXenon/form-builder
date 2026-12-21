import { render } from 'preact';
import { parseFormDefinition, type FormDefinition, type Issue, type Values } from '@form-builder/core';
import {
  FormView,
  SchemaError,
  adoptCss,
  defaultStrings,
  documentCss,
  formCss,
  type CustomControls,
  type Strings,
} from '@form-builder/ui-shared';
import { pageCss, pageSize, type PageOptions } from './paper.js';
import { previewCss, printCss } from './styles.js';

export interface PrintOptions extends PageOptions {
  schema: unknown;
  values?: Values;
  /** Judul dokumen; menjadi nama file bawaan saat "Simpan sebagai PDF". */
  title?: string;
  customControls?: CustomControls;
  strings?: Strings;
}

export type RenderResult = { ok: true; form: FormDefinition } | { ok: false; issues: Issue[] };

function view(options: PrintOptions): { node: preact.VNode; result: RenderResult } {
  const strings = options.strings ?? defaultStrings;
  const parsed = parseFormDefinition(options.schema);
  if (!parsed.success) {
    return { node: <SchemaError issues={parsed.issues} strings={strings} />, result: { ok: false, issues: parsed.issues } };
  }
  return {
    node: (
      <FormView
        form={parsed.data}
        values={options.values ?? {}}
        readOnly
        customControls={options.customControls}
        strings={strings}
      />
    ),
    result: { ok: true, form: parsed.data },
  };
}

/**
 * Render dokumen cetak ke sebuah `Document` (biasanya iframe tersembunyi).
 * Tampilannya memakai `FormView` yang sama dengan renderer, dalam mode baca-saja.
 */
export function renderPrintDocument(doc: Document, options: PrintOptions): RenderResult {
  doc.title = options.title ?? '';
  doc.documentElement.lang = 'id';

  const style = doc.createElement('style');
  style.textContent = [pageCss(options), documentCss, printCss].join('\n');
  doc.head.append(style);

  const mount = doc.createElement('div');
  mount.className = 'fb-root fb-print';
  doc.body.append(mount);

  const { node, result } = view(options);
  render(node, mount);
  return result;
}

export interface PrintHandle {
  result: RenderResult;
  /** Selesai saat dialog cetak ditutup. */
  done: Promise<void>;
}

/**
 * Cetak form di iframe tersembunyi yang terisolasi dari halaman host,
 * lalu buka dialog cetak browser (pengguna dapat memilih "Simpan sebagai PDF").
 * Jika skema tidak valid, dialog tidak dibuka.
 */
export async function printForm(options: PrintOptions): Promise<PrintHandle> {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(iframe);

  const win = iframe.contentWindow!;
  const doc = iframe.contentDocument!;
  doc.open();
  doc.write('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
  doc.close();

  const cleanup = () => iframe.remove();
  const result = renderPrintDocument(doc, options);
  if (!result.ok) {
    cleanup();
    return { result, done: Promise.resolve() };
  }

  await doc.fonts?.ready;

  const done = new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(fallback);
      cleanup();
      resolve();
    };
    // Cadangan untuk browser yang tidak mengirim `afterprint`.
    const fallback = setTimeout(finish, 120_000);
    win.addEventListener('afterprint', finish, { once: true });
  });
  win.focus();
  win.print();
  return { result, done };
}

export interface PrintPreview {
  update(options: PrintOptions): RenderResult;
  destroy(): void;
}

/**
 * Pratinjau layar dari hasil cetak: lebar kertas sebenarnya di dalam Shadow DOM.
 * Dipakai untuk membandingkan tampilan renderer dan print.
 */
export function createPrintPreview(host: HTMLElement, options: PrintOptions): PrintPreview {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  adoptCss(root, [formCss, printCss, previewCss].join('\n'));
  const page = document.createElement('div');
  page.className = 'fb-root fb-print-page';
  root.append(page);

  const update = (opts: PrintOptions): RenderResult => {
    const { width, margin } = pageSize(opts);
    page.style.width = `${width}mm`;
    page.style.padding = `${margin}mm`;
    const { node, result } = view(opts);
    render(node, page);
    return result;
  };
  update(options);
  return { update, destroy: () => render(null, page) };
}
