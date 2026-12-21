import type { ComponentType } from 'preact';
import type { CheckboxField, DateField, LeafField, NumberField, SelectField, TextField } from '@form-builder/core';
import type { Strings } from './strings.js';

export interface ControlProps<F = LeafField> {
  field: F;
  /** id DOM, unik di dalam satu shadow root. */
  id: string;
  value: unknown;
  disabled?: boolean;
  /** Tampilkan nilai sebagai teks statis (untuk print dan pratinjau). */
  readOnly?: boolean;
  invalid?: boolean;
  describedBy?: string;
  /** Dipakai saat control tampil tanpa label (sel tabel). */
  ariaLabel?: string;
  strings: Strings;
  onChange: (value: unknown) => void;
}

function aria({ invalid, describedBy, ariaLabel }: ControlProps<unknown>) {
  return {
    'aria-invalid': invalid ? ('true' as const) : undefined,
    'aria-describedby': describedBy,
    'aria-label': ariaLabel,
  };
}

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}

function Box({ checked }: { checked: boolean }) {
  return <span class="fb-box" data-checked={checked ? 'true' : 'false'} aria-hidden="true" />;
}

function TextControl(p: ControlProps<TextField>) {
  const { field, id, value, disabled, onChange } = p;
  const str = typeof value === 'string' ? value : '';
  if (p.readOnly) {
    return (
      <div class="fb-static" id={id} data-multiline={field.multiline ? '' : undefined}>
        {str}
      </div>
    );
  }
  if (field.multiline) {
    return (
      <textarea
        class="fb-textarea"
        id={id}
        rows={4}
        value={str}
        placeholder={field.placeholder}
        disabled={disabled}
        {...aria(p)}
        onInput={(e) => onChange(e.currentTarget.value)}
      />
    );
  }
  return (
    <input
      class="fb-input"
      type="text"
      id={id}
      value={str}
      placeholder={field.placeholder}
      disabled={disabled}
      {...aria(p)}
      onInput={(e) => onChange(e.currentTarget.value)}
    />
  );
}

function NumberControl(p: ControlProps<NumberField>) {
  const { field, id, value, disabled, onChange } = p;
  const want = typeof value === 'number' ? String(value) : '';
  if (p.readOnly) {
    return (
      <div class="fb-static" id={id}>
        {want}
      </div>
    );
  }
  return (
    <input
      class="fb-input"
      type="number"
      id={id}
      inputMode={field.integer ? 'numeric' : 'decimal'}
      step={field.integer ? 1 : 'any'}
      placeholder={field.placeholder}
      disabled={disabled}
      {...aria(p)}
      // Nilai disinkronkan manual agar input sebagian seperti "1." tidak terhapus saat render ulang.
      ref={(el) => {
        if (el && el.value !== want && !(el.value !== '' && Number(el.value) === value)) el.value = want;
      }}
      onInput={(e) => {
        const raw = e.currentTarget.value;
        const n = Number(raw);
        onChange(raw === '' || Number.isNaN(n) ? undefined : n);
      }}
    />
  );
}

function DateControl(p: ControlProps<DateField>) {
  const { field, id, value, disabled, onChange } = p;
  if (p.readOnly) {
    return (
      <div class="fb-static" id={id}>
        {typeof value === 'string' && value ? formatDate(value) : ''}
      </div>
    );
  }
  return (
    <input
      class="fb-input"
      type="date"
      id={id}
      value={typeof value === 'string' ? value : ''}
      min={field.min}
      max={field.max}
      disabled={disabled}
      {...aria(p)}
      onInput={(e) => onChange(e.currentTarget.value)}
    />
  );
}

function SelectControl(p: ControlProps<SelectField>) {
  const { field, id, value, disabled, strings, onChange } = p;
  if (p.readOnly) {
    if (field.multiple) {
      const chosen = Array.isArray(value) ? (value as unknown[]) : [];
      return (
        <div class="fb-choices" id={id}>
          {field.options.map((o) => (
            <label class="fb-check" key={o.value}>
              <Box checked={chosen.includes(o.value)} />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      );
    }
    return (
      <div class="fb-static" id={id}>
        {field.options.find((o) => o.value === value)?.label ?? ''}
      </div>
    );
  }
  if (field.multiple) {
    const selected = Array.isArray(value) ? (value as unknown[]) : [];
    return (
      <div class="fb-choices" role="group" aria-labelledby={`${id}-label`} {...aria(p)}>
        {field.options.map((o, i) => (
          <label class="fb-check" key={o.value}>
            <input
              type="checkbox"
              id={i === 0 ? id : undefined}
              checked={selected.includes(o.value)}
              disabled={disabled}
              onChange={(e) => {
                const next = e.currentTarget.checked ? [...selected, o.value] : selected.filter((v) => v !== o.value);
                // Pertahankan urutan opsi pada skema.
                onChange(field.options.map((x) => x.value).filter((v) => next.includes(v)));
              }}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    );
  }
  const current = typeof value === 'string' ? value : '';
  return (
    <select
      class="fb-select"
      id={id}
      disabled={disabled}
      {...aria(p)}
      onChange={(e) => onChange(e.currentTarget.value)}
    >
      <option value="" selected={current === ''}>
        {strings.selectPlaceholder}
      </option>
      {field.options.map((o) => (
        <option key={o.value} value={o.value} selected={o.value === current}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function CheckboxControl(p: ControlProps<CheckboxField>) {
  const { id, value, disabled, onChange } = p;
  if (p.readOnly) return <Box checked={value === true} />;
  return (
    <input
      type="checkbox"
      id={id}
      checked={value === true}
      disabled={disabled}
      {...aria(p)}
      onChange={(e) => onChange(e.currentTarget.checked)}
    />
  );
}

export const builtinControls: Record<string, ComponentType<ControlProps<any>>> = {
  text: TextControl,
  number: NumberControl,
  date: DateControl,
  select: SelectControl,
  checkbox: CheckboxControl,
};
