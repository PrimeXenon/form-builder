import { render } from 'preact';
import {
  DEFAULT_PAGE,
  FormOpError,
  addField,
  createField,
  duplicateField,
  findField,
  findReferences,
  moveField,
  parseFormDefinition,
  removeField,
  renameField,
  shiftField,
  updateField,
  updateOption,
  type FieldAddress,
  type FieldPatch,
  type FieldType,
  type FormDefinition,
  type Issue,
  type PageSettings,
  type Target,
} from '@form-builder/core';
import { SchemaError, defaultStrings, type Zoom } from '@form-builder/ui-shared';
import { App } from './App.js';
import { addressKey, insertTarget, type DragPayload } from './target.js';

export interface ChangeDetail {
  schema: FormDefinition;
  /** `false` bila skema saat ini belum valid (mis. regex rusak); host sebaiknya tidak menyimpannya. */
  valid: boolean;
  issues: Issue[];
}

export interface BuilderOptions {
  schema?: unknown;
  onChange?: (detail: ChangeDetail) => void;
  onSelect?: (detail: { address: FieldAddress | null }) => void;
  onSchemaError?: (detail: { issues: Issue[] }) => void;
}

export type Mode = 'edit' | 'preview';

const HISTORY_LIMIT = 100;

export interface Actions {
  select(address: FieldAddress | null): void;
  add(type: FieldType): void;
  /** Tambah kolom ke tabel `tableId`, lalu pilih kolom itu. */
  addColumn(tableId: string, type: FieldType): void;
  remove(address: FieldAddress): void;
  confirmRemove(address: FieldAddress): void;
  cancelRemove(): void;
  move(address: FieldAddress, offset: -1 | 1): void;
  duplicate(address: FieldAddress): void;
  update(address: FieldAddress, patch: FieldPatch): void;
  /** Mengembalikan pesan error bila id ditolak. */
  rename(address: FieldAddress, newId: string): string | undefined;
  /** Ubah label/nilai opsi field pilihan; mengembalikan pesan error bila ditolak. */
  updateOption(address: FieldAddress, value: string, patch: { label?: string; value?: string }): string | undefined;
  setMeta(patch: { title?: string; description?: string; page?: PageSettings }): void;
  /** Zoom kanvas/pratinjau. Tidak masuk riwayat undo dan tidak mengubah skema. */
  setZoom(zoom: Zoom): void;
  undo(): void;
  redo(): void;
  setMode(mode: Mode): void;
  openJson(): void;
  closeJson(): void;
  /** Muat skema dari teks JSON (dengan migrasi). Mengembalikan daftar masalah bila ditolak; `undefined` bila berhasil. */
  importJson(text: string): Issue[] | undefined;
  dragStart(payload: DragPayload): void;
  dragEnd(): void;
  getDrag(): DragPayload | null;
  /** `target` sudah berupa posisi akhir (lihat `resolveMove` untuk field yang dipindah). */
  dropNew(type: FieldType, target: Target): void;
  dropMove(address: FieldAddress, target: Target): void;
}

export interface BuilderState {
  form: FormDefinition;
  issues: Issue[];
  selected: FieldAddress | null;
  pendingDelete: FieldAddress | null;
  referenceCount: number;
  canUndo: boolean;
  canRedo: boolean;
  mode: Mode;
  jsonOpen: boolean;
  zoom: Zoom;
}

/** Form baru memuat `page` secara eksplisit, sehingga kertasnya terlihat di JSON dan tidak bergantung pada bawaan library. */
const emptyForm = (): FormDefinition => ({
  schemaVersion: 1,
  title: 'Form tanpa judul',
  page: { paper: DEFAULT_PAGE.paper, orientation: DEFAULT_PAGE.orientation, marginMm: DEFAULT_PAGE.marginMm },
  fields: [],
});

/**
 * Mengelola state builder (skema, seleksi) dan merender `App` ke `mount`.
 * Builder tidak menyimpan apa pun: host menerima skema lewat `onChange`.
 */
export class FormBuilder {
  private form?: FormDefinition;
  private loadIssues?: Issue[];
  private selected: FieldAddress | null = null;
  private pendingDelete: FieldAddress | null = null;
  private mode: Mode = 'edit';
  private jsonOpen = false;
  private zoom: Zoom = 'fit';
  private drag: DragPayload | null = null;
  private undoStack: FormDefinition[] = [];
  private redoStack: FormDefinition[] = [];
  /** Kunci penggabungan: ketikan beruntun pada properti yang sama menjadi satu langkah undo. */
  private lastKey: string | undefined;

  constructor(
    private readonly mount: HTMLElement,
    private readonly opts: BuilderOptions = {},
  ) {
    this.load(opts.schema);
    this.draw();
  }

  // --- API publik -----------------------------------------------------------

  setSchema(raw: unknown): void {
    this.load(raw);
    this.draw();
  }

  /** Skema saat ini; `undefined` bila skema yang dimuat tidak valid. */
  getSchema(): FormDefinition | undefined {
    return this.form;
  }

  getSelection(): FieldAddress | null {
    return this.selected;
  }

  undo(): void {
    this.actions.undo();
  }

  redo(): void {
    this.actions.redo();
  }

  destroy(): void {
    render(null, this.mount);
  }

  // --- Internal -------------------------------------------------------------

  private load(raw: unknown): void {
    this.selected = null;
    this.pendingDelete = null;
    this.mode = 'edit';
    this.jsonOpen = false;
    this.drag = null;
    this.undoStack = [];
    this.redoStack = [];
    this.lastKey = undefined;
    const parsed = parseFormDefinition(raw ?? emptyForm());
    if (parsed.success) {
      this.form = parsed.data;
      this.loadIssues = undefined;
    } else {
      this.form = undefined;
      this.loadIssues = parsed.issues;
      this.opts.onSchemaError?.({ issues: parsed.issues });
    }
  }

  private commit(next: FormDefinition, selected: FieldAddress | null = this.selected, coalesceKey?: string): void {
    const prev = this.form;
    if (prev && next !== prev) {
      const merge = coalesceKey !== undefined && coalesceKey === this.lastKey && this.undoStack.length > 0;
      if (!merge) {
        this.undoStack.push(prev);
        if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
      }
      this.redoStack = [];
    }
    this.lastKey = coalesceKey;
    this.form = next;
    this.selected = selected;
    this.pendingDelete = null;
    this.draw();
    this.emitChange();
  }

  private emitChange(): void {
    if (!this.form) return;
    const parsed = parseFormDefinition(this.form);
    this.opts.onChange?.({ schema: this.form, valid: parsed.success, issues: parsed.success ? [] : parsed.issues });
  }

  /** Pindah ke snapshot lain di riwayat; seleksi dipertahankan bila field-nya masih ada. */
  private travel(from: FormDefinition[], to: FormDefinition[]): void {
    const snapshot = from.pop();
    if (!snapshot || !this.form) return;
    to.push(this.form);
    this.form = snapshot;
    if (this.selected && !findField(snapshot, this.selected)) this.selected = null;
    this.pendingDelete = null;
    this.lastKey = undefined;
    this.draw();
    this.emitChange();
  }

  /** Jalankan operasi skema; operasi yang ditolak tidak mengubah apa pun. */
  private attempt(
    fn: (form: FormDefinition) => FormDefinition | undefined,
    selected?: FieldAddress | null,
    coalesceKey?: string,
  ): void {
    if (!this.form) return;
    try {
      const next = fn(this.form);
      if (next) this.commit(next, selected, coalesceKey);
    } catch (e) {
      if (!(e instanceof FormOpError)) throw e;
    }
  }

  readonly actions: Actions = {
    select: (address) => {
      this.lastKey = undefined;
      this.selected = address;
      this.pendingDelete = null;
      this.draw();
      this.opts.onSelect?.({ address });
    },

    add: (type) => {
      if (!this.form) return;
      const field = createField(type, this.form);
      const target = insertTarget(this.form, this.selected, type);
      const parent = target.parent ? findField(this.form, target.parent) : undefined;
      const address: FieldAddress = parent?.type === 'repeater' ? { id: field.id, parent: parent.id } : field.id;
      this.attempt((form) => addField(form, field, target), address);
      this.opts.onSelect?.({ address: this.selected });
    },

    addColumn: (tableId, type) => {
      if (!this.form) return;
      const field = createField(type, this.form);
      this.attempt((form) => addField(form, field, { parent: tableId }), { id: field.id, parent: tableId });
      this.opts.onSelect?.({ address: this.selected });
    },

    remove: (address) => {
      if (!this.form) return;
      if (findReferences(this.form, address).length > 0) {
        this.pendingDelete = address;
        this.draw();
        return;
      }
      this.actions.confirmRemove(address);
    },

    confirmRemove: (address) => this.attempt((form) => removeField(form, address), null),
    cancelRemove: () => {
      this.pendingDelete = null;
      this.draw();
    },

    move: (address, offset) => this.attempt((form) => shiftField(form, address, offset)),

    duplicate: (address) => {
      if (!this.form) return;
      try {
        const result = duplicateField(this.form, address);
        this.commit(result.form, result.address);
        this.opts.onSelect?.({ address: result.address });
      } catch (e) {
        if (!(e instanceof FormOpError)) throw e;
      }
    },

    update: (address, patch) =>
      this.attempt(
        (form) => updateField(form, address, patch),
        undefined,
        `upd:${addressKey(address)}:${Object.keys(patch).sort().join(',')}`,
      ),

    rename: (address, newId) => {
      if (!this.form) return undefined;
      try {
        const next = renameField(this.form, address, newId);
        const renamed: FieldAddress = typeof address === 'string' ? newId : { id: newId, parent: address.parent };
        // Mengganti id tabel/section tidak mengubah alamat kolom di dalamnya, tetapi alamat kolom memuat id tabel.
        this.commit(next, renamed);
        return undefined;
      } catch (e) {
        if (e instanceof FormOpError) return e.message;
        throw e;
      }
    },

    updateOption: (address, value, patch) => {
      if (!this.form) return undefined;
      try {
        const field = findField(this.form, address);
        const index = field && 'options' in field ? field.options.findIndex((o) => o.value === value) : -1;
        const key = `opt:${addressKey(address)}:${index}:${Object.keys(patch).sort().join(',')}`;
        this.commit(updateOption(this.form, address, value, patch), this.selected, key);
        return undefined;
      } catch (e) {
        if (e instanceof FormOpError) return e.message;
        throw e;
      }
    },

    setMeta: (patch) => {
      this.attempt((form) => {
        const next: FormDefinition = { ...form };
        if ('title' in patch) next.title = patch.title ?? '';
        if ('description' in patch) {
          if (patch.description) next.description = patch.description;
          else delete next.description;
        }
        if ('page' in patch) {
          if (patch.page) next.page = patch.page;
          else delete next.page;
        }
        return next;
      }, undefined, `meta:${Object.keys(patch).sort().join(',')}`);
    },

    setZoom: (zoom) => {
      if (zoom === this.zoom) return;
      this.zoom = zoom;
      this.draw();
    },

    undo: () => this.travel(this.undoStack, this.redoStack),
    redo: () => this.travel(this.redoStack, this.undoStack),

    setMode: (mode) => {
      if (mode === this.mode) return;
      this.mode = mode;
      this.selected = null;
      this.pendingDelete = null;
      this.lastKey = undefined;
      this.draw();
    },

    openJson: () => {
      this.jsonOpen = true;
      this.draw();
    },
    closeJson: () => {
      this.jsonOpen = false;
      this.draw();
    },
    importJson: (text) => {
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch (e) {
        return [{ path: '', message: `JSON tidak valid: ${(e as Error).message}` }];
      }
      const parsed = parseFormDefinition(raw);
      if (!parsed.success) return parsed.issues;
      this.jsonOpen = false;
      this.commit(parsed.data, null);
      this.opts.onSelect?.({ address: null });
      return undefined;
    },

    dragStart: (payload) => {
      this.drag = payload;
    },
    dragEnd: () => {
      this.drag = null;
    },
    getDrag: () => this.drag,

    dropNew: (type, target) => {
      if (!this.form) return;
      const field = createField(type, this.form);
      this.attempt((form) => addField(form, field, target), field.id);
      this.opts.onSelect?.({ address: this.selected });
    },
    dropMove: (address, target) => {
      this.attempt((form) => moveField(form, address, target), address);
    },
  };

  private draw(): void {
    if (!this.form) {
      render(<SchemaError issues={this.loadIssues ?? []} strings={defaultStrings} />, this.mount);
      return;
    }
    const parsed = parseFormDefinition(this.form);
    const state: BuilderState = {
      form: this.form,
      issues: parsed.success ? [] : parsed.issues,
      selected: this.selected && findField(this.form, this.selected) ? this.selected : null,
      pendingDelete: this.pendingDelete,
      referenceCount: this.pendingDelete ? findReferences(this.form, this.pendingDelete).length : 0,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      mode: this.mode,
      jsonOpen: this.jsonOpen,
      zoom: this.zoom,
    };
    render(<App state={state} actions={this.actions} />, this.mount);
  }
}
