import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react';
import type { FieldAddress, FormDefinition, Issue } from '@form-builder/core';
import { defineBuilder, type FbBuilderElement } from '@form-builder/builder';

if (typeof customElements !== 'undefined') defineBuilder();

export interface FormBuilderProps {
  /**
   * Skema yang dimuat. Memuat skema menyetel ulang riwayat undo dan seleksi, sehingga skema
   * yang berasal dari `onChange` (objek yang sama) diabaikan; hanya objek dari luar yang dimuat.
   */
  schema?: unknown;
  /** `valid: false` berarti skema saat ini belum layak disimpan (mis. regex rusak). */
  onChange?: (detail: { schema: FormDefinition; valid: boolean; issues: Issue[] }) => void;
  onSelect?: (detail: { address: FieldAddress | null }) => void;
  onSchemaError?: (detail: { issues: Issue[] }) => void;
  className?: string;
  style?: CSSProperties;
  id?: string;
}

export interface FormBuilderHandle {
  readonly element: FbBuilderElement | null;
  getSchema(): FormDefinition | undefined;
  undo(): void;
  redo(): void;
}

const EVENTS = ['fb-change', 'fb-select', 'fb-schema-error'] as const;

export const FormBuilder = forwardRef<FormBuilderHandle, FormBuilderProps>(function FormBuilder(props, ref) {
  const { schema, className, style, id } = props;
  const el = useRef<FbBuilderElement | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const echoed = useRef<unknown>(undefined);

  useImperativeHandle(
    ref,
    () => ({
      get element() {
        return el.current;
      },
      getSchema: () => el.current!.getSchema(),
      undo: () => el.current!.undo(),
      redo: () => el.current!.redo(),
    }),
    [],
  );

  useEffect(() => {
    const node = el.current!;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const p = latest.current;
      if (e.type === 'fb-change') {
        echoed.current = detail.schema;
        p.onChange?.(detail);
      } else if (e.type === 'fb-select') p.onSelect?.(detail);
      else p.onSchemaError?.(detail);
    };
    for (const type of EVENTS) node.addEventListener(type, handler);
    return () => {
      for (const type of EVENTS) node.removeEventListener(type, handler);
    };
  }, []);

  useEffect(() => {
    if (schema !== undefined && schema !== echoed.current) el.current!.schema = schema;
  }, [schema]);

  return createElement('fb-builder', { ref: el, class: className, style, id });
});
