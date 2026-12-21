import { isBlank } from './conditions.js';
import { MESSAGES } from './messages.js';
import type {
  CheckboxField,
  DateField,
  LeafField,
  NumberField,
  SelectField,
  TextField,
} from './schema.js';

const M = MESSAGES.value;

export interface FieldTypeDefinition<F extends { type: string } = LeafField> {
  type: string;
  /** Dianggap kosong → dicek `required`, dan tidak divalidasi lebih lanjut. */
  isEmpty?(value: unknown, field: F): boolean;
  /** Dipanggil hanya jika nilai tidak kosong. Kembalikan pesan error atau `undefined`. */
  validate(value: unknown, field: F): string | undefined;
  requiredMessage?: string;
}

export interface FieldRegistry {
  register(def: FieldTypeDefinition<any>): void;
  get(type: string): FieldTypeDefinition<any> | undefined;
}

export function createRegistry(defs: FieldTypeDefinition<any>[] = []): FieldRegistry {
  const map = new Map<string, FieldTypeDefinition<any>>();
  for (const d of defs) map.set(d.type, d);
  return {
    register: (def) => void map.set(def.type, def),
    get: (type) => map.get(type),
  };
}

const text: FieldTypeDefinition<TextField> = {
  type: 'text',
  validate(v, f) {
    if (typeof v !== 'string') return M.notText;
    if (f.minLength != null && v.length < f.minLength) return M.minLength(f.minLength);
    if (f.maxLength != null && v.length > f.maxLength) return M.maxLength(f.maxLength);
    if (f.pattern != null && !new RegExp(f.pattern).test(v)) return M.pattern;
    return undefined;
  },
};

const number: FieldTypeDefinition<NumberField> = {
  type: 'number',
  validate(v, f) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return M.notNumber;
    if (f.integer && !Number.isInteger(v)) return M.notInteger;
    if (f.min != null && v < f.min) return M.min(f.min);
    if (f.max != null && v > f.max) return M.max(f.max);
    return undefined;
  },
};

const date: FieldTypeDefinition<DateField> = {
  type: 'date',
  validate(v, f) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return M.notDate;
    const d = new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return M.notDate;
    if (f.min != null && v < f.min) return M.minDate(f.min);
    if (f.max != null && v > f.max) return M.maxDate(f.max);
    return undefined;
  },
};

const select: FieldTypeDefinition<SelectField> = {
  type: 'select',
  validate(v, f) {
    const allowed = new Set(f.options.map((o) => o.value));
    if (f.multiple) {
      if (!Array.isArray(v)) return M.notArray;
      return v.every((x) => typeof x === 'string' && allowed.has(x)) ? undefined : M.invalidOption;
    }
    return typeof v === 'string' && allowed.has(v) ? undefined : M.invalidOption;
  },
};

const checkbox: FieldTypeDefinition<CheckboxField> = {
  type: 'checkbox',
  // `false` dianggap kosong: required berarti harus dicentang.
  isEmpty: (v) => v == null || v === false,
  requiredMessage: M.checkboxRequired,
  validate: (v) => (typeof v === 'boolean' ? undefined : M.notBoolean),
};

export const builtinFieldTypes: FieldTypeDefinition<any>[] = [text, number, date, select, checkbox];

export function createDefaultRegistry(): FieldRegistry {
  return createRegistry(builtinFieldTypes);
}

export function isFieldEmpty(def: FieldTypeDefinition<any> | undefined, value: unknown, field: unknown): boolean {
  return def?.isEmpty ? def.isEmpty(value, field) : isBlank(value);
}
