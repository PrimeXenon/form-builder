import type { Issue, ValidationResult, Values } from '@form-builder/core';
import { createShadowMount, formCss, type CustomControls } from '@form-builder/ui-shared';
import { FormRenderer } from './controller.js';

export const DEFAULT_TAG = 'fb-renderer';

/**
 * <fb-renderer> — merender skema JSON menjadi form di dalam Shadow DOM.
 *
 * Atribut : schema (JSON), values (JSON), disabled, no-submit, submit-label
 * Properti: schema, values, disabled, customControls
 * Metode  : validate(), submit(), reset(), getValues()
 * Event   : fb-change, fb-submit, fb-invalid, fb-schema-error (bubbles + composed)
 */
export class FbRendererElement extends HTMLElement {
  static observedAttributes = ['schema', 'values', 'disabled', 'no-submit', 'submit-label'];

  private readonly renderer: FormRenderer;

  constructor() {
    super();
    const mount = createShadowMount(this, formCss);
    this.renderer = new FormRenderer(mount, {
      onChange: (detail) => this.emit('fb-change', detail),
      onSubmit: (detail) => this.emit('fb-submit', detail),
      onInvalid: (detail) => this.emit('fb-invalid', detail),
      onSchemaError: (detail) => this.emit('fb-schema-error', detail),
    });
  }

  connectedCallback(): void {
    // Properti yang diset sebelum elemen di-upgrade harus diterapkan ulang.
    for (const prop of ['schema', 'values', 'disabled', 'customControls'] as const) {
      if (Object.prototype.hasOwnProperty.call(this, prop)) {
        const value = (this as any)[prop];
        delete (this as any)[prop];
        (this as any)[prop] = value;
      }
    }
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    switch (name) {
      case 'schema':
        this.renderer.setSchema(this.parseJson(value, 'schema'));
        break;
      case 'values':
        this.renderer.setValues((this.parseJson(value, 'values') as Values | undefined) ?? {});
        break;
      case 'disabled':
        this.renderer.setOptions({ disabled: value !== null });
        break;
      case 'no-submit':
        this.renderer.setOptions({ hideSubmit: value !== null });
        break;
      case 'submit-label':
        this.renderer.setOptions({ submitLabel: value ?? undefined });
        break;
    }
  }

  set schema(value: unknown) {
    this.renderer.setSchema(value);
  }

  set values(value: Values) {
    this.renderer.setValues(value ?? {});
  }
  get values(): Values {
    return this.renderer.getValues();
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', !!value);
  }
  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set customControls(value: CustomControls | undefined) {
    this.renderer.setOptions({ customControls: value });
  }

  validate(): ValidationResult {
    return this.renderer.validate();
  }
  submit(): ValidationResult {
    return this.renderer.submit();
  }
  reset(): void {
    this.renderer.reset();
  }
  getValues(): Values {
    return this.renderer.getValues();
  }

  private emit(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private parseJson(text: string | null, attr: string): unknown {
    if (text === null) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      const issues: Issue[] = [{ path: attr, message: `Atribut "${attr}" bukan JSON yang valid` }];
      this.emit('fb-schema-error', { issues });
      return attr === 'schema' ? { schemaVersion: -1 } : undefined;
    }
  }
}

/** Daftarkan custom element. Aman dipanggil berkali-kali. */
export function defineRenderer(tag: string = DEFAULT_TAG): void {
  if (!customElements.get(tag)) customElements.define(tag, FbRendererElement);
}
