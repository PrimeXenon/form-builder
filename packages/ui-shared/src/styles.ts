/**
 * Satu-satunya stylesheet untuk renderer, builder, dan print.
 * Theming lewat CSS custom properties `--fb-*` yang bisa diatur host pada elemen pembungkus.
 */
export const formCss = /* css */ `
:host {
  /* Reset semua properti turunan (font, warna, dll.) dari halaman host. */
  all: initial;
  display: block;
  --fb-font: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --fb-font-size: 14px;
  --fb-line-height: 1.5;
  --fb-color-text: #1f2937;
  --fb-color-muted: #6b7280;
  --fb-color-border: #d1d5db;
  --fb-color-bg: #ffffff;
  --fb-color-bg-subtle: #f9fafb;
  --fb-color-primary: #2563eb;
  --fb-color-primary-text: #ffffff;
  --fb-color-danger: #dc2626;
  --fb-radius: 6px;
  --fb-gap: 16px;
  --fb-control-height: 36px;
}

*, *::before, *::after { box-sizing: border-box; }

.fb-root {
  font-family: var(--fb-font);
  font-size: var(--fb-font-size);
  line-height: var(--fb-line-height);
  color: var(--fb-color-text);
  background: var(--fb-color-bg);
  text-align: left;
}

.fb-form { display: flex; flex-direction: column; gap: var(--fb-gap); }
.fb-title { margin: 0; font-size: 1.5em; font-weight: 600; line-height: 1.25; }
.fb-description, .fb-desc { margin: 0; color: var(--fb-color-muted); }

.fb-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.fb-label { font-weight: 500; }
.fb-req { color: var(--fb-color-danger); margin-left: 2px; }
.fb-desc { font-size: 0.9em; }
.fb-error { margin: 0; color: var(--fb-color-danger); font-size: 0.9em; }

.fb-input, .fb-select, .fb-textarea {
  width: 100%;
  min-height: var(--fb-control-height);
  padding: 6px 10px;
  font: inherit;
  color: inherit;
  background: var(--fb-color-bg);
  border: 1px solid var(--fb-color-border);
  border-radius: var(--fb-radius);
}
.fb-textarea { resize: vertical; }
.fb-input:focus-visible, .fb-select:focus-visible, .fb-textarea:focus-visible,
.fb-btn:focus-visible, .fb-check input:focus-visible {
  outline: 2px solid var(--fb-color-primary);
  outline-offset: 1px;
}
.fb-input:disabled, .fb-select:disabled, .fb-textarea:disabled { background: var(--fb-color-bg-subtle); color: var(--fb-color-muted); }
[aria-invalid="true"] { border-color: var(--fb-color-danger); }

.fb-check { display: inline-flex; align-items: flex-start; gap: 8px; cursor: pointer; }
.fb-check input { margin: 3px 0 0; accent-color: var(--fb-color-primary); }
.fb-choices { display: flex; flex-direction: column; gap: 6px; }

.fb-section { display: flex; flex-direction: column; gap: var(--fb-gap); padding-top: var(--fb-gap); border-top: 1px solid var(--fb-color-border); }
.fb-section-title { margin: 0; font-size: 1.15em; font-weight: 600; }

.fb-table-wrap { overflow-x: auto; }
.fb-table { width: 100%; border-collapse: collapse; }
.fb-table th, .fb-table td { padding: 6px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--fb-color-border); }
.fb-table th { font-weight: 500; white-space: nowrap; }
.fb-empty { color: var(--fb-color-muted); text-align: center; }
.fb-cell { display: flex; flex-direction: column; gap: 4px; min-width: 120px; }

.fb-btn {
  min-height: var(--fb-control-height);
  padding: 6px 14px;
  font: inherit;
  font-weight: 500;
  color: var(--fb-color-text);
  background: var(--fb-color-bg);
  border: 1px solid var(--fb-color-border);
  border-radius: var(--fb-radius);
  cursor: pointer;
}
.fb-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.fb-btn-primary { color: var(--fb-color-primary-text); background: var(--fb-color-primary); border-color: var(--fb-color-primary); }
.fb-btn-danger { color: var(--fb-color-danger); }
.fb-actions { display: flex; gap: 8px; }

.fb-unsupported { margin: 0; color: var(--fb-color-muted); font-style: italic; }
.fb-schema-error { padding: 12px; color: var(--fb-color-danger); background: #fef2f2; border: 1px solid #fecaca; border-radius: var(--fb-radius); }
.fb-schema-error h3 { margin: 0 0 6px; font-size: 1em; }
.fb-schema-error ul { margin: 0; padding-left: 20px; }

.fb-static {
  min-height: var(--fb-control-height);
  padding: 6px 10px;
  background: var(--fb-color-bg);
  border: 1px solid var(--fb-color-border);
  border-radius: var(--fb-radius);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
/* Textarea 4 baris dan versi statisnya harus setinggi sama (border-box: padding 12px + border 2px). */
.fb-textarea, .fb-static[data-multiline] { min-height: calc(4em * var(--fb-line-height) + 14px); }
.fb-box {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  margin-top: 3px;
  font-size: 12px;
  line-height: 1;
  border: 1.5px solid var(--fb-color-text);
  border-radius: 3px;
}
.fb-box[data-checked="true"]::after { content: "\\2713"; }

.fb-design-empty { margin: 0; padding: 12px; text-align: center; color: var(--fb-color-muted); border: 1px dashed var(--fb-color-border); border-radius: var(--fb-radius); }

.fb-sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
`;

/** Untuk dokumen biasa (mis. iframe cetak): `:host` diganti `:root`. */
export const documentCss = formCss.replaceAll(':host', ':root');

/**
 * Tampilan ala PDF viewer (latar abu-abu, lembar kertas, toolbar zoom). Dipasang bersama `formCss`
 * oleh renderer, builder, dan pratinjau print; dokumen cetak sungguhan tidak memakainya.
 */
export const viewerCss = /* css */ `
.fb-root { height: 100%; }
.fb-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background: #e5e7eb;
}
.fb-zoombar {
  display: flex;
  flex: none;
  gap: 6px;
  align-items: center;
  padding: 6px 12px;
  font-size: 13px;
  color: var(--fb-color-text);
  background: var(--fb-color-bg);
  border-bottom: 1px solid var(--fb-color-border);
}
.fb-zoombar .fb-btn { min-height: 28px; padding: 0 10px; }
.fb-zoombar-paper { color: var(--fb-color-muted); }
.fb-zoombar-spacer { flex: 1; }
.fb-zoom-value { min-width: 56px; font-variant-numeric: tabular-nums; }
.fb-zoombar .fb-btn[aria-pressed="true"] { color: var(--fb-color-primary-text); background: var(--fb-color-primary); border-color: var(--fb-color-primary); }
/* Lajur gulir tetap ada supaya "pas lebar" tidak berayun saat scrollbar muncul/hilang. */
.fb-scroll { flex: 1; min-height: 0; overflow: auto; scrollbar-gutter: stable; }
/* width: max-content + min-width: 100% — lembar yang lebih lebar dari area tetap bisa digulir di kedua sisi. */
.fb-stage { display: flex; justify-content: center; width: max-content; min-width: 100%; padding: 24px; }
.fb-sheet { flex: none; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25); }
`;
