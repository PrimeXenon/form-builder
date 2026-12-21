import { render } from 'preact';
import {
  parseFormDefinition,
  validateValues,
  type FieldRegistry,
  type FormDefinition,
  type Issue,
  type ParseResult,
  type ValidationResult,
  type Values,
} from '@form-builder/core';
import {
  FormView,
  PaperViewer,
  SchemaError,
  defaultStrings,
  setValue,
  type CustomControls,
  type Strings,
  type Zoom,
} from '@form-builder/ui-shared';

export interface RendererOptions {
  schema?: unknown;
  values?: Values;
  disabled?: boolean;
  /** Sembunyikan tombol kirim bawaan; host memanggil `submit()` sendiri. */
  hideSubmit?: boolean;
  submitLabel?: string;
  customControls?: CustomControls;
  registry?: FieldRegistry;
  strings?: Strings;
  /** 1 = 100% (ukuran kertas sebenarnya); `'fit'` (bawaan) = pas lebar tanpa memperbesar. */
  zoom?: Zoom;
  onZoom?: (zoom: Zoom) => void;
  onChange?: (detail: { values: Values; errors: Record<string, string> }) => void;
  onSubmit?: (detail: { values: Values }) => void;
  onInvalid?: (detail: { errors: Record<string, string> }) => void;
  onSchemaError?: (detail: { issues: Issue[] }) => void;
}

/**
 * Mengelola state form (skema, nilai, error) dan merender `FormView` ke `mount`.
 * Tidak bergantung pada Web Component, sehingga mudah dites dan dipakai ulang.
 */
export class FormRenderer {
  private parsed?: ParseResult;
  private values: Values = {};
  private errors: Record<string, string> = {};
  private showErrors = false;
  private opts: RendererOptions;
  private zoom: Zoom;

  constructor(
    private readonly mount: HTMLElement,
    options: RendererOptions = {},
  ) {
    this.opts = { ...options };
    this.zoom = options.zoom ?? 'fit';
    if (options.values) this.values = { ...options.values };
    if (options.schema !== undefined) this.parse(options.schema);
    this.draw();
  }

  // --- API publik -----------------------------------------------------------

  setSchema(raw: unknown): void {
    this.parse(raw);
    this.showErrors = false;
    this.errors = {};
    this.draw();
  }

  setValues(values: Values): void {
    this.values = { ...values };
    this.refreshErrors();
    this.draw();
  }

  /** Nilai saat ini, tanpa field tersembunyi dan tanpa nilai kosong. */
  getValues(): Values {
    const form = this.form();
    return form ? validateValues(form, this.values, this.validateOptions()).values : { ...this.values };
  }

  setOptions(patch: Partial<RendererOptions>): void {
    this.opts = { ...this.opts, ...patch };
    if ('zoom' in patch) this.zoom = patch.zoom ?? 'fit';
    this.draw();
  }

  getZoom(): Zoom {
    return this.zoom;
  }

  /** Validasi dan tampilkan error. Setelah ini error diperbarui langsung saat nilai berubah. */
  validate(): ValidationResult {
    const form = this.form();
    if (!form) return { valid: false, errors: {}, values: {} };
    this.showErrors = true;
    const result = validateValues(form, this.values, this.validateOptions());
    this.errors = result.errors;
    this.draw();
    return result;
  }

  submit(): ValidationResult {
    const result = this.validate();
    if (result.valid) {
      this.opts.onSubmit?.({ values: result.values });
    } else {
      this.opts.onInvalid?.({ errors: result.errors });
      this.mount.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
    return result;
  }

  reset(): void {
    this.values = {};
    this.errors = {};
    this.showErrors = false;
    this.draw();
  }

  destroy(): void {
    render(null, this.mount);
  }

  // --- Internal -------------------------------------------------------------

  private form(): FormDefinition | undefined {
    return this.parsed?.success ? this.parsed.data : undefined;
  }

  private validateOptions() {
    return { registry: this.opts.registry };
  }

  private parse(raw: unknown): void {
    this.parsed = parseFormDefinition(raw);
    if (!this.parsed.success) this.opts.onSchemaError?.({ issues: this.parsed.issues });
  }

  private refreshErrors(): void {
    const form = this.form();
    if (this.showErrors && form) this.errors = validateValues(form, this.values, this.validateOptions()).errors;
  }

  private handleChange = (fieldId: string, value: unknown): void => {
    this.values = setValue(this.values, fieldId, value);
    this.refreshErrors();
    this.draw();
    this.opts.onChange?.({ values: this.getValues(), errors: this.errors });
  };

  private handleZoom = (zoom: Zoom): void => {
    this.zoom = zoom;
    this.draw();
    this.opts.onZoom?.(zoom);
  };

  private handleSubmit = (e: Event): void => {
    e.preventDefault();
    this.submit();
  };

  private draw(): void {
    const { opts, parsed } = this;
    const strings = opts.strings ?? defaultStrings;
    if (!parsed) {
      render(null, this.mount);
      return;
    }
    if (!parsed.success) {
      render(<SchemaError issues={parsed.issues} strings={strings} />, this.mount);
      return;
    }
    // Kesalahan skema tidak punya kertas yang bisa ditampilkan, jadi dirender polos (di atas).
    render(
      <PaperViewer page={parsed.data.page} zoom={this.zoom} onZoom={this.handleZoom} strings={strings}>
      <form noValidate onSubmit={this.handleSubmit}>
        <FormView
          form={parsed.data}
          values={this.values}
          errors={this.errors}
          disabled={opts.disabled}
          customControls={opts.customControls}
          strings={strings}
          onChange={this.handleChange}
        />
        {!opts.hideSubmit && (
          <div class="fb-actions" style="margin-top: var(--fb-gap)">
            <button type="submit" class="fb-btn fb-btn-primary" disabled={opts.disabled}>
              {opts.submitLabel ?? strings.submit}
            </button>
          </div>
        )}
      </form>
      </PaperViewer>,
      this.mount,
    );
  }
}
