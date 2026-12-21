import { render } from 'preact';
import {
  FormOpError,
  addField,
  createField,
  duplicateField,
  findField,
  findReferences,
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
} from '@form-builder/core';
import { SchemaError, defaultStrings } from '@form-builder/ui-shared';
import { App } from './App.js';
import { insertTarget } from './target.js';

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
  setMeta(patch: { title?: string; description?: string }): void;
}

export interface BuilderState {
  form: FormDefinition;
  issues: Issue[];
  selected: FieldAddress | null;
  pendingDelete: FieldAddress | null;
  referenceCount: number;
}

const emptyForm = (): FormDefinition => ({ schemaVersion: 1, title: 'Form tanpa judul', fields: [] });

/**
 * Mengelola state builder (skema, seleksi) dan merender `App` ke `mount`.
 * Builder tidak menyimpan apa pun: host menerima skema lewat `onChange`.
 */
export class FormBuilder {
  private form?: FormDefinition;
  private loadIssues?: Issue[];
  private selected: FieldAddress | null = null;
  private pendingDelete: FieldAddress | null = null;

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

  destroy(): void {
    render(null, this.mount);
  }

  // --- Internal -------------------------------------------------------------

  private load(raw: unknown): void {
    this.selected = null;
    this.pendingDelete = null;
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

  private commit(next: FormDefinition, selected: FieldAddress | null = this.selected): void {
    this.form = next;
    this.selected = selected;
    this.pendingDelete = null;
    this.draw();
    const parsed = parseFormDefinition(next);
    this.opts.onChange?.({ schema: next, valid: parsed.success, issues: parsed.success ? [] : parsed.issues });
  }

  /** Jalankan operasi skema; operasi yang ditolak tidak mengubah apa pun. */
  private attempt(fn: (form: FormDefinition) => FormDefinition | undefined, selected?: FieldAddress | null): void {
    if (!this.form) return;
    try {
      const next = fn(this.form);
      if (next) this.commit(next, selected);
    } catch (e) {
      if (!(e instanceof FormOpError)) throw e;
    }
  }

  readonly actions: Actions = {
    select: (address) => {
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

    update: (address, patch) => this.attempt((form) => updateField(form, address, patch)),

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
        this.commit(updateOption(this.form, address, value, patch));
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
        return next;
      });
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
    };
    render(<App state={state} actions={this.actions} />, this.mount);
  }
}
