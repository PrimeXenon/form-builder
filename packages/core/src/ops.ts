/**
 * Operasi pengeditan skema untuk builder. Semua fungsi murni: tidak mengubah
 * input dan mengembalikan `FormDefinition` baru. Operasi yang tidak valid
 * melempar `FormOpError` dan tidak mengubah apa pun.
 *
 * Alamat field (`FieldAddress`): string = field tingkat-atas (termasuk di dalam
 * section); `{ id, parent }` = kolom di dalam repeater `parent`.
 */
import { collectConditionFields } from './conditions.js';
import { isRepeater, isSection } from './fields.js';
import { MESSAGES } from './messages.js';
import type { Condition, Field, FormDefinition, LeafCondition, RepeaterField, SelectField } from './schema.js';

const O = MESSAGES.ops;
const D = MESSAGES.defaults;
const ID_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export type FieldAddress = string | { id: string; parent: string };
/** `parent` = id section atau repeater; kosong = tingkat atas. `index` kosong = paling akhir. */
export interface Target {
  parent?: string;
  index?: number;
}
export type FieldType = 'text' | 'number' | 'date' | 'select' | 'checkbox' | 'repeater' | 'section';

export class FormOpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FormOpError';
  }
}

// ---------------------------------------------------------------------------
// Lokasi
// ---------------------------------------------------------------------------

interface Container {
  parent?: string;
  kind: 'root' | 'section' | 'repeater';
  list: readonly Field[];
}

function containers(form: FormDefinition): Container[] {
  const out: Container[] = [{ kind: 'root', list: form.fields }];
  const visit = (fields: readonly Field[]) => {
    for (const f of fields) {
      if (isSection(f)) {
        out.push({ parent: f.id, kind: 'section', list: f.children });
        visit(f.children);
      } else if (isRepeater(f)) {
        out.push({ parent: f.id, kind: 'repeater', list: f.columns });
      }
    }
  };
  visit(form.fields);
  return out;
}

export interface Location {
  field: Field;
  parent?: string;
  kind: Container['kind'];
  index: number;
}

export function locateField(form: FormDefinition, addr: FieldAddress): Location {
  const id = typeof addr === 'string' ? addr : addr.id;
  for (const c of containers(form)) {
    const eligible =
      typeof addr === 'string' ? c.kind !== 'repeater' : c.kind === 'repeater' && c.parent === addr.parent;
    if (!eligible) continue;
    const index = c.list.findIndex((f) => f.id === id);
    if (index >= 0) return { field: c.list[index]!, parent: c.parent, kind: c.kind, index };
  }
  throw new FormOpError(O.notFound(id));
}

export function findField(form: FormDefinition, addr: FieldAddress): Field | undefined {
  try {
    return locateField(form, addr).field;
  } catch {
    return undefined;
  }
}

/** Id yang saling berbagi lingkup: tingkat-atas dan isi section (bukan kolom repeater). */
function rootLevelIds(form: FormDefinition): Set<string> {
  const ids = new Set<string>();
  for (const c of containers(form)) if (c.kind !== 'repeater') for (const f of c.list) ids.add(f.id);
  return ids;
}

function allIds(form: FormDefinition): Set<string> {
  const ids = new Set<string>();
  for (const c of containers(form)) for (const f of c.list) ids.add(f.id);
  return ids;
}

// ---------------------------------------------------------------------------
// Pengubahan daftar (immutable)
// ---------------------------------------------------------------------------

function withList(form: FormDefinition, parent: string | undefined, fn: (list: Field[]) => Field[]): FormDefinition {
  if (parent === undefined) return { ...form, fields: fn(form.fields) };
  const rec = (fields: Field[]): Field[] =>
    fields.map((f) => {
      if (f.id === parent && isSection(f)) return { ...f, children: fn(f.children) };
      if (f.id === parent && isRepeater(f)) return { ...f, columns: fn(f.columns) as RepeaterField['columns'] };
      if (isSection(f)) return { ...f, children: rec(f.children) };
      return f;
    });
  return { ...form, fields: rec(form.fields) };
}

const insertAt = (list: Field[], index: number, field: Field): Field[] => [
  ...list.slice(0, index),
  field,
  ...list.slice(index),
];

const removeFrom = (form: FormDefinition, loc: Location): FormDefinition =>
  withList(form, loc.parent, (list) => list.filter((_, i) => i !== loc.index));

const replaceAt = (form: FormDefinition, loc: Location, field: Field): FormDefinition =>
  withList(form, loc.parent, (list) => list.map((f, i) => (i === loc.index ? field : f)));

function assertPlacement(form: FormDefinition, field: Field, target: Target): number {
  const container = containers(form).find((c) => c.parent === target.parent);
  if (!container) throw new FormOpError(O.notFound(target.parent ?? ''));
  if (container.kind === 'repeater' && (isSection(field) || isRepeater(field))) {
    throw new FormOpError(O.invalidPlacement);
  }
  const index = target.index ?? container.list.length;
  if (!Number.isInteger(index) || index < 0 || index > container.list.length) {
    throw new FormOpError(O.indexOutOfRange);
  }
  const taken = container.kind === 'repeater' ? new Set(container.list.map((f) => f.id)) : rootLevelIds(form);
  const incoming = container.kind === 'repeater' ? [field.id] : subtreeRootLevelIds(field);
  for (const id of incoming) {
    if (taken.has(id)) throw new FormOpError(MESSAGES.schema.duplicateId(id));
  }
  return index;
}

function subtreeRootLevelIds(field: Field): string[] {
  return isSection(field) ? [field.id, ...field.children.flatMap(subtreeRootLevelIds)] : [field.id];
}

// ---------------------------------------------------------------------------
// Kondisi: penelusuran, penulisan ulang, dan pembersihan rujukan
// ---------------------------------------------------------------------------

interface CondCtx {
  /** Terisi bila field berada di dalam kolom sebuah repeater. */
  repeater?: RepeaterField;
}

function rewriteConditions(
  form: FormDefinition,
  fn: (cond: Condition, ctx: CondCtx) => Condition | undefined,
): FormDefinition {
  const apply = (f: Field, ctx: CondCtx): Field => {
    const next: any = { ...f };
    for (const key of ['visibleWhen', 'requiredWhen'] as const) {
      const cond = f[key];
      if (!cond) continue;
      const result = fn(cond, ctx);
      if (result === undefined) delete next[key];
      else next[key] = result;
    }
    if (isSection(f)) next.children = f.children.map((c) => apply(c, ctx));
    else if (isRepeater(f)) next.columns = f.columns.map((c) => apply(c, { repeater: f }));
    return next;
  };
  return { ...form, fields: form.fields.map((f) => apply(f, {})) };
}

function mapRefs(cond: Condition, fn: (id: string) => string): Condition {
  switch (cond.op) {
    case 'and':
    case 'or':
      return { ...cond, conditions: cond.conditions.map((c) => mapRefs(c, fn)) };
    case 'not':
      return { ...cond, condition: mapRefs(cond.condition, fn) };
    default:
      return { ...cond, field: fn(cond.field) };
  }
}

/** Buang bagian kondisi yang merujuk field yang sudah tidak ada. and/or yang kehilangan semua anak ikut hilang. */
function pruneCondition(cond: Condition, valid: (id: string) => boolean): Condition | undefined {
  switch (cond.op) {
    case 'and':
    case 'or': {
      const kept = cond.conditions.map((c) => pruneCondition(c, valid)).filter((c): c is Condition => !!c);
      return kept.length ? { ...cond, conditions: kept } : undefined;
    }
    case 'not': {
      const inner = pruneCondition(cond.condition, valid);
      return inner ? { ...cond, condition: inner } : undefined;
    }
    default:
      return valid(cond.field) ? cond : undefined;
  }
}

function mapLeaves(cond: Condition, fn: (leaf: LeafCondition) => LeafCondition): Condition {
  switch (cond.op) {
    case 'and':
    case 'or':
      return { ...cond, conditions: cond.conditions.map((c) => mapLeaves(c, fn)) };
    case 'not':
      return { ...cond, condition: mapLeaves(cond.condition, fn) };
    default:
      return fn(cond);
  }
}

const inColumns = (ctx: CondCtx, id: string) => !!ctx.repeater?.columns.some((c) => c.id === id);

/** Hapus semua kondisi yang merujuk field di luar lingkupnya. */
export function pruneDanglingConditions(form: FormDefinition): FormDefinition {
  const ids = rootLevelIds(form);
  return rewriteConditions(form, (c, ctx) => pruneCondition(c, (id) => ids.has(id) || inColumns(ctx, id)));
}

function eachField(
  form: FormDefinition,
  cb: (field: Field, ctx: CondCtx, address: FieldAddress) => void,
): void {
  const visit = (fields: readonly Field[], ctx: CondCtx) => {
    for (const f of fields) {
      cb(f, ctx, ctx.repeater ? { id: f.id, parent: ctx.repeater.id } : f.id);
      if (isSection(f)) visit(f.children, ctx);
      else if (isRepeater(f)) visit(f.columns, { repeater: f });
    }
  };
  visit(form.fields, {});
}

/** Field lain yang kondisinya merujuk ke field ini (berguna untuk peringatan sebelum menghapus). */
export function findReferences(form: FormDefinition, addr: FieldAddress): FieldAddress[] {
  const target = typeof addr === 'string' ? { id: addr, parent: undefined } : addr;
  const out: FieldAddress[] = [];
  eachField(form, (f, ctx, address) => {
    const refs = [f.visibleWhen, f.requiredWhen].flatMap((c) => (c ? collectConditionFields(c) : []));
    const hit = refs.some((ref) => {
      if (ref !== target.id) return false;
      return target.parent !== undefined
        ? ctx.repeater?.id === target.parent
        : !inColumns(ctx, ref);
    });
    if (hit) out.push(address);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Pembuatan field
// ---------------------------------------------------------------------------

const ID_BASE: Record<FieldType, string> = {
  text: 'teks',
  number: 'angka',
  date: 'tanggal',
  select: 'pilihan',
  checkbox: 'centang',
  repeater: 'tabel',
  section: 'bagian',
};

function uniqueId(taken: ReadonlySet<string>, base: string, start = 1): string {
  let n = start;
  while (taken.has(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}

const baseOf = (id: string) => id.replace(/_\d+$/, '') || id;

/** Field baru dengan id unik di seluruh form dan label bawaan. Belum ditambahkan ke form. */
export function createField(type: FieldType, form: FormDefinition): Field {
  const id = uniqueId(allIds(form), ID_BASE[type]);
  switch (type) {
    case 'text':
      return { type, id, label: D.text };
    case 'number':
      return { type, id, label: D.number };
    case 'date':
      return { type, id, label: D.date };
    case 'checkbox':
      return { type, id, label: D.checkbox };
    case 'select':
      return {
        type,
        id,
        label: D.select,
        options: [
          { value: 'opsi_1', label: D.option(1) },
          { value: 'opsi_2', label: D.option(2) },
        ],
      };
    case 'repeater':
      return { type, id, label: D.repeater, columns: [{ type: 'text', id: 'kolom_1', label: D.column(1) }] };
    case 'section':
      return { type, id, label: D.section, children: [] };
  }
}

// ---------------------------------------------------------------------------
// Operasi
// ---------------------------------------------------------------------------

export function addField(form: FormDefinition, field: Field, target: Target = {}): FormDefinition {
  const index = assertPlacement(form, field, target);
  return withList(form, target.parent, (list) => insertAt(list, index, field));
}

/** Hapus field (beserta isinya) dan bersihkan kondisi yang merujuknya. */
export function removeField(form: FormDefinition, addr: FieldAddress): FormDefinition {
  return pruneDanglingConditions(removeFrom(form, locateField(form, addr)));
}

/** Buang rujukan ke field `addr` dari kondisi-kondisi yang memakainya. */
function stripReferences(form: FormDefinition, addr: FieldAddress): FormDefinition {
  const target = typeof addr === 'string' ? { id: addr, parent: undefined } : addr;
  return rewriteConditions(form, (cond, ctx) => {
    const resolves = target.parent !== undefined ? ctx.repeater?.id === target.parent : !inColumns(ctx, target.id);
    return resolves ? pruneCondition(cond, (id) => id !== target.id) : cond;
  });
}

/**
 * Pindahkan field. `target.index` adalah posisi di daftar tujuan setelah field diangkat.
 *
 * Memindahkan field antara tingkat-atas dan kolom repeater (atau antar repeater) mengubah
 * lingkup nama: rujukan yang tadinya menunjuk field ini, serta rujukan milik field ini
 * sendiri yang bisa jadi menunjuk field lain di lingkup baru, dibuang agar kondisi tidak
 * diam-diam berubah makna.
 */
export function moveField(form: FormDefinition, addr: FieldAddress, target: Target): FormDefinition {
  const loc = locateField(form, addr);
  if (target.parent !== undefined && isSection(loc.field)) {
    const inside = new Set(subtreeRootLevelIds(loc.field));
    if (inside.has(target.parent)) throw new FormOpError(O.intoSelf);
  }
  if (target.parent !== undefined && target.parent === loc.field.id) throw new FormOpError(O.intoSelf);

  const targetContainer = containers(form).find((c) => c.parent === target.parent);
  const scopeKey = (kind: Container['kind'], parent?: string) => (kind === 'repeater' ? parent : undefined);
  const crossScope = !!targetContainer && scopeKey(loc.kind, loc.parent) !== scopeKey(targetContainer.kind, target.parent);

  let source = form;
  let field = loc.field;
  if (crossScope) {
    const columnIds = (kind: Container['kind'], parent?: string) =>
      new Set(kind === 'repeater' ? containers(form).find((c) => c.parent === parent)!.list.map((f) => f.id) : []);
    const shadowed = new Set([...columnIds(loc.kind, loc.parent), ...columnIds(targetContainer.kind, target.parent)]);
    const own = (c?: Condition) => (c ? pruneCondition(c, (id) => !shadowed.has(id)) : undefined);
    const next: any = { ...field, visibleWhen: own(field.visibleWhen), requiredWhen: own(field.requiredWhen) };
    for (const key of ['visibleWhen', 'requiredWhen']) if (next[key] === undefined) delete next[key];
    field = next;
    source = stripReferences(form, addr);
  }

  const without = removeFrom(source, loc);
  const index = assertPlacement(without, field, target);
  const moved = withList(without, target.parent, (list) => insertAt(list, index, field));
  return pruneDanglingConditions(moved);
}

export function canMoveField(form: FormDefinition, addr: FieldAddress, target: Target): boolean {
  try {
    moveField(form, addr, target);
    return true;
  } catch {
    return false;
  }
}

/** Geser satu posisi (-1 ke atas, +1 ke bawah) di dalam daftar yang sama. */
export function shiftField(form: FormDefinition, addr: FieldAddress, offset: -1 | 1): FormDefinition {
  const loc = locateField(form, addr);
  const size = containers(form).find((c) => c.parent === loc.parent)!.list.length;
  const index = Math.min(size - 1, Math.max(0, loc.index + offset));
  return index === loc.index ? form : moveField(form, addr, { parent: loc.parent, index });
}

export type FieldPatch = { [key: string]: unknown };

/** Ubah properti field. Nilai `undefined` menghapus properti. `id` dan `type` tidak bisa diubah di sini. */
export function updateField(form: FormDefinition, addr: FieldAddress, patch: FieldPatch): FormDefinition {
  for (const key of ['id', 'type']) {
    if (key in patch) throw new FormOpError(O.protectedKey(key));
  }
  const loc = locateField(form, addr);
  const next: any = { ...loc.field };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  const updated = replaceAt(form, loc, next);
  // Mengubah kolom atau isi bisa membuat rujukan kondisi menggantung.
  return 'columns' in patch || 'children' in patch ? pruneDanglingConditions(updated) : updated;
}

/** Ganti id field dan perbarui semua kondisi yang merujuknya. */
export function renameField(form: FormDefinition, addr: FieldAddress, newId: string): FormDefinition {
  const loc = locateField(form, addr);
  const oldId = loc.field.id;
  if (newId === oldId) return form;
  if (!ID_PATTERN.test(newId)) throw new FormOpError(MESSAGES.schema.invalidId);

  const container = containers(form).find((c) => c.parent === loc.parent)!;
  const taken = loc.kind === 'repeater' ? new Set(container.list.map((f) => f.id)) : rootLevelIds(form);
  if (taken.has(newId)) throw new FormOpError(MESSAGES.schema.duplicateId(newId));

  const columnOf = loc.kind === 'repeater' ? loc.parent : undefined;
  const rewritten = rewriteConditions(form, (cond, ctx) => {
    // Kolom hanya dirujuk dari kondisi di repeater yang sama; field biasa tidak berlaku
    // di repeater yang punya kolom bernama sama (kolom menimpanya).
    const applies = columnOf !== undefined ? ctx.repeater?.id === columnOf : !inColumns(ctx, oldId);
    return applies ? mapRefs(cond, (id) => (id === oldId ? newId : id)) : cond;
  });
  const fresh = locateField(rewritten, addr);
  return replaceAt(rewritten, fresh, { ...fresh.field, id: newId });
}

/**
 * Gandakan field tepat setelah aslinya, dengan id baru (dan id baru untuk isi section).
 * Kondisi di dalam salinan yang merujuk field di dalam salinan ikut diarahkan ke id baru.
 */
export function duplicateField(
  form: FormDefinition,
  addr: FieldAddress,
): { form: FormDefinition; address: FieldAddress } {
  const loc = locateField(form, addr);
  const clone: Field = structuredClone(loc.field);
  clone.label += D.copySuffix;

  if (loc.kind === 'repeater') {
    const siblings = containers(form).find((c) => c.parent === loc.parent)!.list;
    clone.id = uniqueId(new Set(siblings.map((f) => f.id)), baseOf(clone.id), 2);
    const next = withList(form, loc.parent, (list) => insertAt(list, loc.index + 1, clone));
    return { form: next, address: { id: clone.id, parent: loc.parent! } };
  }

  const taken = rootLevelIds(form);
  const idMap = new Map<string, string>();
  const assign = (f: Field) => {
    const id = uniqueId(taken, baseOf(f.id), 2);
    taken.add(id);
    idMap.set(f.id, id);
    f.id = id;
    if (isSection(f)) f.children.forEach(assign);
  };
  assign(clone);

  const remapped = rewriteConditions({ ...form, fields: [clone] }, (cond, ctx) =>
    mapRefs(cond, (id) => (inColumns(ctx, id) ? id : (idMap.get(id) ?? id))),
  ).fields[0]!;
  const next = withList(form, loc.parent, (list) => insertAt(list, loc.index + 1, remapped));
  return { form: next, address: remapped.id };
}

// ---------------------------------------------------------------------------
// Kondisi: kandidat field dan opsi pilihan
// ---------------------------------------------------------------------------

export interface ConditionCandidate {
  id: string;
  field: Field;
}

/**
 * Field yang boleh dijadikan syarat bagi field `addr`, sesuai urutan di dokumen.
 * Tidak termasuk field itu sendiri, isi section-nya, dan section. Untuk kolom tabel:
 * kolom saudara lebih dulu, lalu field tingkat-atas yang tidak tertimpa nama kolom.
 */
export function conditionCandidates(form: FormDefinition, addr: FieldAddress): ConditionCandidate[] {
  const loc = locateField(form, addr);
  const self = loc.field;
  const excluded = new Set(isSection(self) ? subtreeRootLevelIds(self) : [self.id]);
  const out: ConditionCandidate[] = [];
  const columnIds = new Set<string>();
  if (loc.kind === 'repeater') {
    const siblings = containers(form).find((c) => c.parent === loc.parent)!.list;
    for (const c of siblings) {
      columnIds.add(c.id);
      if (c.id !== self.id) out.push({ id: c.id, field: c });
    }
  }
  eachField(form, (f, ctx) => {
    if (ctx.repeater || isSection(f) || excluded.has(f.id) || columnIds.has(f.id)) return;
    out.push({ id: f.id, field: f });
  });
  return out;
}

/**
 * Ubah label dan/atau nilai sebuah opsi. Bila nilai berubah, kondisi yang membandingkan
 * field ini dengan nilai lama ikut diperbarui, supaya tidak diam-diam tidak pernah terpenuhi.
 */
export function updateOption(
  form: FormDefinition,
  addr: FieldAddress,
  value: string,
  patch: { label?: string; value?: string },
): FormDefinition {
  const loc = locateField(form, addr);
  const field = loc.field;
  if (field.type !== 'select' || !('options' in field)) throw new FormOpError(O.notSelect(field.id));
  const index = field.options.findIndex((o) => o.value === value);
  if (index < 0) throw new FormOpError(O.optionNotFound(value));

  const next = patch.value ?? value;
  if (next === '') throw new FormOpError(O.emptyOptionValue);
  if (next !== value && field.options.some((o) => o.value === next)) {
    throw new FormOpError(MESSAGES.schema.duplicateOption(next));
  }

  let working = form;
  if (next !== value) {
    const swap = (v: unknown) => (v === value ? next : v);
    working = rewriteConditions(form, (cond, ctx) => {
      const applies = loc.kind === 'repeater' ? ctx.repeater?.id === loc.parent : !inColumns(ctx, field.id);
      if (!applies) return cond;
      return mapLeaves(cond, (leaf) => {
        if (leaf.field !== field.id) return leaf;
        if (leaf.op === 'in') return { ...leaf, values: leaf.values.map((v) => swap(v) as typeof v) };
        if (leaf.op === 'eq' || leaf.op === 'neq' || leaf.op === 'contains') return { ...leaf, value: swap(leaf.value) as typeof leaf.value };
        return leaf;
      });
    });
  }
  const fresh = locateField(working, addr);
  const options = (fresh.field as SelectField).options.map((o, i) =>
    i === index ? { value: next, label: patch.label ?? o.label } : o,
  );
  return replaceAt(working, fresh, { ...fresh.field, options } as Field);
}
