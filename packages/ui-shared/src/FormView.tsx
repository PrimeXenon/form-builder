import { Fragment, type ComponentChildren, type ComponentType } from 'preact';
import {
  isFieldRequired,
  isFieldVisible,
  isRepeater,
  isSection,
  type Field,
  type FieldAddress,
  type FormDefinition,
  type LeafField,
  type RepeaterField,
  type SelectField,
  type Values,
} from '@form-builder/core';
import { builtinControls, type ControlProps } from './controls.js';
import { defaultStrings, type Strings } from './strings.js';
import { setValue } from './values.js';

export type CustomControls = Record<string, ComponentType<ControlProps<any>>>;

export interface FieldWrapperInfo {
  field: Field;
  /** String untuk field tingkat-atas (termasuk di dalam section). */
  address: FieldAddress;
  /** Hasil render field; bungkus dan kembalikan. */
  node: ComponentChildren;
}

export interface FormViewProps {
  form: FormDefinition;
  values: Values;
  /** Kunci = path field, mis. `nama` atau `barang.0.qty`. */
  errors?: Record<string, string>;
  disabled?: boolean;
  /** Nilai tampil sebagai teks statis, tanpa tombol tambah/hapus baris. */
  readOnly?: boolean;
  onChange?: (fieldId: string, value: unknown) => void;
  /** Mode desain (builder): semua field tampil walau kondisinya menyembunyikan, dan section kosong diberi petunjuk. */
  design?: boolean;
  /** Membungkus tiap field tingkat-atas, mis. untuk lapisan seleksi di builder. */
  fieldWrapper?: (info: FieldWrapperInfo) => ComponentChildren;
  /** Control untuk tipe field kustom (`x-...`) atau pengganti bawaan. */
  customControls?: CustomControls;
  strings?: Strings;
}

interface Ctx {
  errors: Record<string, string>;
  disabled: boolean;
  readOnly: boolean;
  strings: Strings;
  controls: CustomControls;
  design: boolean;
  wrap?: (info: FieldWrapperInfo) => ComponentChildren;
  onChange: (fieldId: string, value: unknown) => void;
}

const noop = () => {};

/**
 * Tampilan form murni (tanpa state). Renderer, builder, dan print
 * memakai komponen ini agar hasilnya konsisten.
 */
export function FormView(props: FormViewProps) {
  const ctx: Ctx = {
    errors: props.errors ?? {},
    disabled: props.disabled ?? false,
    readOnly: props.readOnly ?? false,
    strings: props.strings ?? defaultStrings,
    controls: { ...builtinControls, ...props.customControls },
    design: props.design ?? false,
    wrap: props.fieldWrapper,
    onChange: props.onChange ?? noop,
  };
  const { form, values } = props;
  return (
    <div class="fb-form">
      {form.title && <h2 class="fb-title">{form.title}</h2>}
      {form.description && <p class="fb-description">{form.description}</p>}
      <Fields fields={form.fields} values={values} ctx={ctx} />
    </div>
  );
}

function Fields({ fields, values, ctx }: { fields: readonly Field[]; values: Values; ctx: Ctx }) {
  return (
    <>
      {fields
        .filter((f) => ctx.design || isFieldVisible(f, values))
        .map((f) => {
          const node = <FieldView field={f} values={values} ctx={ctx} />;
          return <Fragment key={f.id}>{ctx.wrap ? ctx.wrap({ field: f, address: f.id, node }) : node}</Fragment>;
        })}
    </>
  );
}

function FieldView({ field, values, ctx }: { field: Field; values: Values; ctx: Ctx }) {
  if (isSection(field)) {
    return (
      <section class="fb-section">
        <h3 class="fb-section-title">{field.label}</h3>
        {field.description && <p class="fb-desc">{field.description}</p>}
        <Fields fields={field.children} values={values} ctx={ctx} />
        {ctx.design && field.children.length === 0 && <p class="fb-design-empty">{ctx.strings.emptySection}</p>}
      </section>
    );
  }
  if (isRepeater(field)) return <RepeaterView field={field} values={values} ctx={ctx} />;
  return (
    <LeafView
      field={field}
      path={field.id}
      value={values[field.id]}
      scope={values}
      ctx={ctx}
      onChange={(v) => ctx.onChange(field.id, v)}
    />
  );
}

interface LeafViewProps {
  field: LeafField;
  path: string;
  value: unknown;
  scope: Values;
  ctx: Ctx;
  onChange: (value: unknown) => void;
  /** Tanpa label dan deskripsi, untuk sel tabel. */
  bare?: boolean;
}

function Control({ field, ctx, ...rest }: Omit<ControlProps, 'strings'> & { ctx: Ctx }) {
  const C = ctx.controls[field.type];
  if (!C) return <p class="fb-unsupported">{ctx.strings.unsupported(field.type)}</p>;
  return <C field={field} strings={ctx.strings} {...rest} />;
}

function LeafView({ field, path, value, scope, ctx, onChange, bare }: LeafViewProps) {
  const id = `fb-${path}`;
  const error = ctx.errors[path];
  const errId = error ? `${id}-err` : undefined;
  const descId = !bare && field.description ? `${id}-desc` : undefined;
  const describedBy = [descId, errId].filter(Boolean).join(' ') || undefined;
  const required = isFieldRequired(field, scope);

  const control = (
    <Control
      field={field}
      ctx={ctx}
      id={id}
      value={value}
      disabled={ctx.disabled}
      readOnly={ctx.readOnly}
      invalid={!!error}
      describedBy={describedBy}
      ariaLabel={bare ? field.label : undefined}
      onChange={onChange}
    />
  );
  const errorEl = error && (
    <p class="fb-error" id={errId} role="alert">
      {error}
    </p>
  );

  if (bare) {
    return (
      <div class="fb-cell">
        {control}
        {errorEl}
      </div>
    );
  }

  const mark = required && (
    <span class="fb-req" aria-hidden="true">
      *
    </span>
  );
  const sr = required && <span class="fb-sr-only"> ({ctx.strings.requiredMark})</span>;
  const desc = descId && (
    <p class="fb-desc" id={descId}>
      {field.description}
    </p>
  );

  if (field.type === 'checkbox') {
    return (
      <div class="fb-field" data-type={field.type}>
        <label class="fb-check">
          {control}
          <span>
            {field.label}
            {mark}
            {sr}
          </span>
        </label>
        {desc}
        {errorEl}
      </div>
    );
  }

  const isGroup = field.type === 'select' && !!(field as SelectField).multiple;
  return (
    <div class="fb-field" data-type={field.type}>
      {isGroup ? (
        <span class="fb-label" id={`${id}-label`}>
          {field.label}
          {mark}
          {sr}
        </span>
      ) : ctx.readOnly ? (
        <span class="fb-label">
          {field.label}
          {mark}
          {sr}
        </span>
      ) : (
        <label class="fb-label" for={id}>
          {field.label}
          {mark}
          {sr}
        </label>
      )}
      {desc}
      {control}
      {errorEl}
    </div>
  );
}

function RepeaterView({ field, values, ctx }: { field: RepeaterField; values: Values; ctx: Ctx }) {
  const raw = values[field.id];
  const rows: Values[] = Array.isArray(raw) ? (raw as Values[]) : [];
  const error = ctx.errors[field.id];
  const required = isFieldRequired(field, values);
  const maxed = field.maxRows != null && rows.length >= field.maxRows;
  const setRows = (next: Values[]) => ctx.onChange(field.id, next);
  const labelId = `fb-${field.id}-label`;

  return (
    <div class="fb-field" data-type="repeater" role="group" aria-labelledby={labelId}>
      <span class="fb-label" id={labelId}>
        {field.label}
        {required && (
          <span class="fb-req" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {field.description && <p class="fb-desc">{field.description}</p>}
      <div class="fb-table-wrap">
        <table class="fb-table">
          <thead>
            <tr>
              {field.columns.map((c) => (
                <th scope="col" key={c.id}>
                  {c.label}
                  {c.required && (
                    <span class="fb-req" aria-hidden="true">
                      *
                    </span>
                  )}
                </th>
              ))}
              {!ctx.readOnly && (
                <th scope="col">
                  <span class="fb-sr-only">{ctx.strings.rowActions}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td class="fb-empty" colSpan={field.columns.length + (ctx.readOnly ? 0 : 1)}>
                  {ctx.strings.noRows}
                </td>
              </tr>
            )}
            {rows.map((row, i) => {
              const rowScope = { ...values, ...row };
              return (
                <tr key={i}>
                  {field.columns.map((col) => (
                    <td key={col.id}>
                      {(ctx.design || isFieldVisible(col, rowScope)) && (
                        <LeafView
                          bare
                          field={col}
                          path={`${field.id}.${i}.${col.id}`}
                          value={row[col.id]}
                          scope={rowScope}
                          ctx={ctx}
                          onChange={(v) => setRows(rows.map((r, j) => (j === i ? setValue(r, col.id, v) : r)))}
                        />
                      )}
                    </td>
                  ))}
                  {!ctx.readOnly && (
                    <td>
                      <button
                        type="button"
                        class="fb-btn fb-btn-danger"
                        disabled={ctx.disabled}
                        aria-label={ctx.strings.removeRow(i + 1)}
                        onClick={() => setRows(rows.filter((_, j) => j !== i))}
                      >
                        ×
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!ctx.readOnly && (
        <div class="fb-actions">
          <button type="button" class="fb-btn" disabled={ctx.disabled || maxed} onClick={() => setRows([...rows, {}])}>
            {ctx.strings.addRow}
          </button>
        </div>
      )}
      {error && (
        <p class="fb-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
