import {
  createElement,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
} from 'react';
import type { Issue, ValidationResult, Values } from '@form-builder/core';
import { defineRenderer, type CustomControls, type FbRendererElement } from '@form-builder/renderer';

if (typeof customElements !== 'undefined') defineRenderer();

export interface FormRendererProps {
  /** Skema JSON. Ganti dengan objek baru untuk memuat skema lain. */
  schema?: unknown;
  /** Nilai form. Pembaruan dari `onChange` yang dikembalikan apa adanya tidak memicu muat ulang. */
  values?: Values;
  disabled?: boolean;
  /** Sembunyikan tombol kirim bawaan; kirim lewat `ref.submit()`. */
  hideSubmit?: boolean;
  submitLabel?: string;
  customControls?: CustomControls;
  onChange?: (detail: { values: Values; errors: Record<string, string> }) => void;
  onSubmit?: (detail: { values: Values }) => void;
  onInvalid?: (detail: { errors: Record<string, string> }) => void;
  onSchemaError?: (detail: { issues: Issue[] }) => void;
  className?: string;
  style?: CSSProperties;
  id?: string;
}

export interface FormRendererHandle {
  /** Elemen `<fb-renderer>` di bawahnya. */
  readonly element: FbRendererElement | null;
  validate(): ValidationResult;
  submit(): ValidationResult;
  reset(): void;
  getValues(): Values;
}

const EVENTS = ['fb-change', 'fb-submit', 'fb-invalid', 'fb-schema-error'] as const;

export const FormRenderer = forwardRef<FormRendererHandle, FormRendererProps>(function FormRenderer(props, ref) {
  const { schema, values, disabled, hideSubmit, submitLabel, customControls, className, style, id } = props;
  const el = useRef<FbRendererElement | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const echoed = useRef<Values | undefined>(undefined);

  useImperativeHandle(
    ref,
    () => ({
      get element() {
        return el.current;
      },
      validate: () => el.current!.validate(),
      submit: () => el.current!.submit(),
      reset: () => el.current!.reset(),
      getValues: () => el.current!.getValues(),
    }),
    [],
  );

  // Event bubbling dari elemen → callback terbaru (tanpa memasang ulang listener).
  useEffect(() => {
    const node = el.current!;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const p = latest.current;
      if (e.type === 'fb-change') {
        echoed.current = detail.values;
        p.onChange?.(detail);
      } else if (e.type === 'fb-submit') p.onSubmit?.(detail);
      else if (e.type === 'fb-invalid') p.onInvalid?.(detail);
      else p.onSchemaError?.(detail);
    };
    for (const type of EVENTS) node.addEventListener(type, handler);
    return () => {
      for (const type of EVENTS) node.removeEventListener(type, handler);
    };
  }, []);

  // Skema dipasang sebelum nilai: nilai awal diterapkan pada skema yang benar.
  useEffect(() => {
    if (schema !== undefined) el.current!.schema = schema;
  }, [schema]);

  useEffect(() => {
    if (values !== undefined && values !== echoed.current) el.current!.values = values;
  }, [values]);

  useEffect(() => {
    el.current!.disabled = !!disabled;
  }, [disabled]);

  useEffect(() => {
    const node = el.current!;
    node.toggleAttribute('no-submit', !!hideSubmit);
    if (submitLabel === undefined) node.removeAttribute('submit-label');
    else node.setAttribute('submit-label', submitLabel);
  }, [hideSubmit, submitLabel]);

  useEffect(() => {
    el.current!.customControls = customControls;
  }, [customControls]);

  // React 18 dan 19 sama-sama meneruskan `class` apa adanya ke custom element.
  return createElement('fb-renderer', { ref: el, class: className, style, id });
});
