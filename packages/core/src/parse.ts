import { collectConditionFields } from './conditions.js';
import { isRepeater, isSection } from './fields.js';
import { MESSAGES } from './messages.js';
import {
  FormShapeSchema,
  SCHEMA_VERSION,
  type Condition,
  type Field,
  type FormDefinition,
} from './schema.js';

const S = MESSAGES.schema;

export interface Issue {
  path: string;
  message: string;
}

export type ParseResult =
  | { success: true; data: FormDefinition }
  | { success: false; issues: Issue[] };

// ---------------------------------------------------------------------------
// Migrasi antar versi skema. Kunci = versi asal, hasil = versi berikutnya.
// ---------------------------------------------------------------------------

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;
const migrations: Record<number, Migration> = {};

export function migrateDefinition(raw: unknown): { ok: true; value: unknown } | { ok: false; issue: Issue } {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, issue: { path: '', message: S.invalidInput } };
  }
  let current = raw as Record<string, unknown>;
  if (typeof current.schemaVersion !== 'number') {
    return { ok: false, issue: { path: 'schemaVersion', message: S.missingVersion } };
  }
  let version: number = current.schemaVersion;
  if (!Number.isInteger(version) || version < 1 || version > SCHEMA_VERSION) {
    return { ok: false, issue: { path: 'schemaVersion', message: S.unsupportedVersion(version) } };
  }
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) return { ok: false, issue: { path: 'schemaVersion', message: S.unsupportedVersion(version) } };
    current = step(current);
    version = current.schemaVersion as number;
  }
  return { ok: true, value: current };
}

// ---------------------------------------------------------------------------
// Pemeriksaan integritas: id unik dan rujukan kondisi valid.
// ---------------------------------------------------------------------------

function checkIntegrity(form: FormDefinition): Issue[] {
  const issues: Issue[] = [];
  const rootIds = new Set<string>();

  const collectIds = (fields: readonly Field[], path: string) => {
    fields.forEach((f, i) => {
      const p = `${path}.${i}`;
      if (rootIds.has(f.id)) issues.push({ path: `${p}.id`, message: S.duplicateId(f.id) });
      rootIds.add(f.id);
      if (isSection(f)) collectIds(f.children, `${p}.children`);
    });
  };
  collectIds(form.fields, 'fields');

  const checkCondition = (cond: Condition | undefined, scope: Set<string>, path: string) => {
    if (!cond) return;
    for (const id of collectConditionFields(cond)) {
      if (!scope.has(id)) issues.push({ path, message: S.unknownField(id) });
    }
  };

  const checkOptions = (f: Field, path: string) => {
    if (f.type !== 'select' || !('options' in f)) return;
    const seen = new Set<string>();
    f.options.forEach((o, i) => {
      if (seen.has(o.value)) issues.push({ path: `${path}.options.${i}.value`, message: S.duplicateOption(o.value) });
      seen.add(o.value);
    });
  };

  const checkRange = (f: Field, path: string) => {
    const lo = 'min' in f ? f.min : undefined;
    const hi = 'max' in f ? f.max : undefined;
    if (lo != null && hi != null && lo > hi) issues.push({ path, message: S.invalidRange });
  };

  const walk = (fields: readonly Field[], path: string) => {
    fields.forEach((f, i) => {
      const p = `${path}.${i}`;
      checkCondition(f.visibleWhen, rootIds, `${p}.visibleWhen`);
      checkCondition(f.requiredWhen, rootIds, `${p}.requiredWhen`);
      checkOptions(f, p);
      checkRange(f, p);
      if (isSection(f)) walk(f.children, `${p}.children`);
      if (isRepeater(f)) {
        const colIds = new Set<string>();
        f.columns.forEach((c, ci) => {
          const cp = `${p}.columns.${ci}`;
          if (colIds.has(c.id)) issues.push({ path: `${cp}.id`, message: S.duplicateId(c.id) });
          colIds.add(c.id);
        });
        const scope = new Set([...rootIds, ...colIds]);
        f.columns.forEach((c, ci) => {
          const cp = `${p}.columns.${ci}`;
          checkCondition(c.visibleWhen, scope, `${cp}.visibleWhen`);
          checkCondition(c.requiredWhen, scope, `${cp}.requiredWhen`);
          checkOptions(c, cp);
          checkRange(c, cp);
        });
      }
    });
  };
  walk(form.fields, 'fields');

  return issues;
}

/** Migrasi, validasi bentuk skema, lalu cek integritas. Tidak pernah melempar error. */
export function parseFormDefinition(raw: unknown): ParseResult {
  const migrated = migrateDefinition(raw);
  if (!migrated.ok) return { success: false, issues: [migrated.issue] };

  const parsed = FormShapeSchema.safeParse(migrated.value);
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    };
  }
  const issues = checkIntegrity(parsed.data);
  return issues.length ? { success: false, issues } : { success: true, data: parsed.data };
}
