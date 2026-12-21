import { evaluateCondition } from './conditions.js';
import { isRepeater, isSection } from './fields.js';
import { MESSAGES } from './messages.js';
import { createDefaultRegistry, isFieldEmpty, type FieldRegistry } from './registry.js';
import type { Field, FormDefinition, LeafField, RepeaterField, Values } from './schema.js';

const M = MESSAGES.value;

export interface ValidationResult {
  valid: boolean;
  /** Kunci = path field, mis. `nama` atau `barang.0.qty`. */
  errors: Record<string, string>;
  /** Nilai tanpa field tersembunyi. */
  values: Values;
}

export interface ValidateOptions {
  registry?: FieldRegistry;
}

export function isFieldVisible(field: Field, scope: Values): boolean {
  return !field.visibleWhen || evaluateCondition(field.visibleWhen, scope);
}

export function isFieldRequired(field: Field, scope: Values): boolean {
  if (field.required) return true;
  return !!field.requiredWhen && evaluateCondition(field.requiredWhen, scope);
}

export function validateValues(
  form: FormDefinition,
  values: Values,
  options: ValidateOptions = {},
): ValidationResult {
  const registry = options.registry ?? createDefaultRegistry();
  const errors: Record<string, string> = {};
  const cleaned: Values = {};

  const checkLeaf = (field: LeafField, value: unknown, scope: Values, path: string): boolean => {
    const def = registry.get(field.type);
    if (isFieldEmpty(def, value, field)) {
      if (isFieldRequired(field, scope)) {
        errors[path] = def?.requiredMessage ?? M.required;
      }
      return false;
    }
    const message = def?.validate(value, field);
    if (message) errors[path] = message;
    return true;
  };

  const checkRepeater = (field: RepeaterField, value: unknown, scope: Values, path: string): unknown => {
    if (value == null) {
      if (isFieldRequired(field, scope) || (field.minRows ?? 0) > 0) {
        errors[path] = isFieldRequired(field, scope) ? M.required : M.minRows(field.minRows ?? 0);
      }
      return undefined;
    }
    if (!Array.isArray(value)) {
      errors[path] = M.notArray;
      return undefined;
    }
    if (value.length === 0 && isFieldRequired(field, scope)) errors[path] = M.required;
    else if (field.minRows != null && value.length < field.minRows) errors[path] = M.minRows(field.minRows);
    else if (field.maxRows != null && value.length > field.maxRows) errors[path] = M.maxRows(field.maxRows);

    return value.map((row, i) => {
      if (row === null || typeof row !== 'object' || Array.isArray(row)) {
        errors[`${path}.${i}`] = M.notRow;
        return {};
      }
      const rowValues = row as Values;
      const rowScope = { ...scope, ...rowValues };
      const cleanRow: Values = {};
      for (const col of field.columns) {
        if (!isFieldVisible(col, rowScope)) continue;
        const v = rowValues[col.id];
        if (checkLeaf(col, v, rowScope, `${path}.${i}.${col.id}`)) cleanRow[col.id] = v;
      }
      return cleanRow;
    });
  };

  const walk = (fields: readonly Field[]): void => {
    for (const field of fields) {
      if (!isFieldVisible(field, values)) continue;
      if (isSection(field)) {
        walk(field.children);
      } else if (isRepeater(field)) {
        const result = checkRepeater(field, values[field.id], values, field.id);
        if (result !== undefined) cleaned[field.id] = result;
      } else if (checkLeaf(field, values[field.id], values, field.id)) {
        cleaned[field.id] = values[field.id];
      }
    }
  };

  walk(form.fields);
  return { valid: Object.keys(errors).length === 0, errors, values: cleaned };
}
