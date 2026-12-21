import type { FormDefinition, Issue } from '@form-builder/core';
import { createShadowMount, formCss, viewerCss } from '@form-builder/ui-shared';
import { FormBuilder } from './controller.js';
import { builderCss } from './styles.js';

export const DEFAULT_TAG = 'fb-builder';

/**
 * <fb-builder> — editor visual yang menghasilkan skema JSON, di dalam Shadow DOM.
 * Builder tidak menyimpan apa pun; host menyimpan skema dari event `fb-change`.
 *
 * Atribut : schema (JSON; kosong = form baru)
 * Properti: schema (get: skema saat ini, set: muat skema)
 * Metode  : getSchema(), undo(), redo()
 * Event   : fb-change {schema, valid, issues}, fb-select {address}, fb-schema-error {issues}
 */
export class FbBuilderElement extends HTMLElement {
  static observedAttributes = ['schema'];

  private readonly builder: FormBuilder;

  constructor() {
    super();
    const mount = createShadowMount(this, formCss + viewerCss + builderCss);
    this.builder = new FormBuilder(mount, {
      onChange: (detail) => this.emit('fb-change', detail),
      onSelect: (detail) => this.emit('fb-select', detail),
      onSchemaError: (detail) => this.emit('fb-schema-error', detail),
    });
  }

  connectedCallback(): void {
    if (Object.prototype.hasOwnProperty.call(this, 'schema')) {
      const value = (this as any).schema;
      delete (this as any).schema;
      this.schema = value;
    }
  }

  attributeChangedCallback(_name: string, _old: string | null, value: string | null): void {
    if (value === null) return this.builder.setSchema(undefined);
    try {
      this.builder.setSchema(JSON.parse(value));
    } catch {
      const issues: Issue[] = [{ path: 'schema', message: 'Atribut "schema" bukan JSON yang valid' }];
      this.emit('fb-schema-error', { issues });
      this.builder.setSchema({ schemaVersion: -1 });
    }
  }

  set schema(value: unknown) {
    this.builder.setSchema(value);
  }
  get schema(): FormDefinition | undefined {
    return this.builder.getSchema();
  }

  getSchema(): FormDefinition | undefined {
    return this.builder.getSchema();
  }

  undo(): void {
    this.builder.undo();
  }

  redo(): void {
    this.builder.redo();
  }

  private emit(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

/** Daftarkan custom element. Aman dipanggil berkali-kali. */
export function defineBuilder(tag: string = DEFAULT_TAG): void {
  if (!customElements.get(tag)) customElements.define(tag, FbBuilderElement);
}
