/** Gaya tambahan builder. Dipakai bersama `formCss` agar kanvas identik dengan renderer. */
export const builderCss = /* css */ `
/* Builder mengisi tinggi elemen host (host menentukan tingginya; minimal 520px). */
.fb-root { height: 100%; }
.fbb {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 520px;
  color: var(--fb-color-text);
  font-family: var(--fb-font);
  font-size: var(--fb-font-size);
  line-height: var(--fb-line-height);
  background: #f3f4f6;
  border: 1px solid var(--fb-color-border);
}
.fbb-body {
  display: grid;
  flex: 1;
  grid-template-columns: 200px minmax(0, 1fr) 300px;
  min-height: 0;
}
.fbb-body-single { grid-template-columns: minmax(0, 1fr); }
.fbb-topbar {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 12px;
  background: var(--fb-color-bg);
  border-bottom: 1px solid var(--fb-color-border);
}
.fbb-topbar .fb-btn { min-height: 30px; padding: 2px 12px; }
.fbb-spacer { flex: 1; }
.fbb-seg { display: inline-flex; }
.fbb-seg .fb-btn:first-child { border-radius: var(--fb-radius) 0 0 var(--fb-radius); }
.fbb-seg .fb-btn:last-child { margin-left: -1px; border-radius: 0 var(--fb-radius) var(--fb-radius) 0; }
.fbb-seg .fb-btn[aria-pressed="true"] { color: var(--fb-color-primary-text); background: var(--fb-color-primary); border-color: var(--fb-color-primary); }
.fbb-preview-hint { margin: 0; padding: 8px 12px; background: var(--fb-color-bg); border-bottom: 1px solid var(--fb-color-border); }

.fbb-modal { position: absolute; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(17, 24, 39, 0.45); }
.fbb-dialog {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(720px, 100%);
  max-height: 100%;
  padding: 16px;
  overflow: auto;
  background: var(--fb-color-bg);
  border-radius: var(--fb-radius);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
}
.fbb-json { min-height: 320px; font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-size: 12px; white-space: pre; }

.fbb-palette, .fbb-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 12px;
  overflow: auto;
  background: var(--fb-color-bg);
}
.fbb-palette { border-right: 1px solid var(--fb-color-border); }
.fbb-panel { border-left: 1px solid var(--fb-color-border); }
.fbb-group { display: flex; flex-direction: column; gap: 10px; }
.fbb-heading { margin: 0; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--fb-color-muted); }
.fbb-palette-list { display: flex; flex-direction: column; gap: 6px; }
.fbb-palette-item { width: 100%; text-align: left; }
.fbb-row { display: flex; flex-direction: column; gap: 4px; }

/* Kanvas = PaperViewer (latar abu-abu, lembar kertas, toolbar zoom) dari ui-shared.
   Ukuran, margin, dan bayangan lembar ditentukan di sana; di sini hanya perilaku builder. */
.fbb-canvas, .fbb-preview { min-width: 0; min-height: 0; }
.fbb-paper {
  display: flex;
  flex-direction: column;
  gap: var(--fb-gap);
}
.fbb-preview { display: flex; flex-direction: column; background: #e5e7eb; }
.fbb-preview-view { display: flex; flex: 1; flex-direction: column; min-height: 0; }
.fbb-preview-view > .fb-viewer { flex: 1; height: auto; }

/* Lapisan seleksi. .fbb-hit sengaja ada SEBELUM isi di DOM: field di dalam section
   (juga berposisi) tergambar di atas lapisan section-nya. */
.fbb-node { position: relative; }
.fbb-hit { position: absolute; inset: -4px; z-index: 1; border-radius: var(--fb-radius); cursor: pointer; }
.fbb-hit:hover { outline: 1px dashed var(--fb-color-primary); }
.fbb-hit:focus-visible { outline: 2px solid var(--fb-color-primary); }
.fbb-node[data-selected="true"] > .fbb-hit {
  outline: 2px solid var(--fb-color-primary);
  background: rgba(37, 99, 235, 0.06);
}
.fbb-palette-item[draggable="true"] { cursor: grab; }
.fbb-hit[draggable="true"] { cursor: grab; }

/* Penanda drop: garis di atas/bawah field, kotak putus-putus untuk "masuk ke section", garis di akhir form. */
.fbb-node[data-drop="before"]::before, .fbb-node[data-drop="after"]::after, .fbb-paper[data-drop="end"]::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  z-index: 6;
  height: 3px;
  background: var(--fb-color-primary);
  border-radius: 2px;
  pointer-events: none;
}
.fbb-node[data-drop="before"]::before { top: -10px; }
.fbb-node[data-drop="after"]::after { bottom: -10px; }
.fbb-paper { position: relative; }
.fbb-paper[data-drop="end"]::after { bottom: 8px; left: var(--fb-margin, 24px); right: var(--fb-margin, 24px); }
.fbb-node[data-drop="into"] > .fbb-hit { outline: 2px dashed var(--fb-color-primary); background: rgba(37, 99, 235, 0.1); }

.fbb-toolbar {
  position: absolute;
  top: -20px;
  right: 0;
  z-index: 5;
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 2px;
  background: var(--fb-color-bg);
  border: 1px solid var(--fb-color-border);
  border-radius: var(--fb-radius);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
}
.fbb-toolbar .fb-btn { min-height: 28px; padding: 2px 8px; }
.fbb-toolbar-note { padding: 0 6px; font-size: 12px; }

.fbb-cols { display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none; }
.fbb-col { display: flex; gap: 4px; align-items: center; }
.fbb-col .fb-btn { min-height: 30px; padding: 2px 8px; }
.fbb-col-name { flex: 1; min-width: 0; overflow: hidden; text-align: left; text-overflow: ellipsis; white-space: nowrap; }

.fbb-subheading { margin: 0; font-size: 13px; font-weight: 600; }
.fbb-options, .fbb-rules { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.fbb-option { display: flex; flex-direction: column; gap: 4px; }
.fbb-option .fbb-col .fb-input { flex: 1; min-width: 0; }
.fbb-cond { display: flex; flex-direction: column; gap: 8px; }
.fbb-rule {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 32px 8px 8px;
  background: var(--fb-color-bg-subtle);
  border: 1px solid var(--fb-color-border);
  border-radius: var(--fb-radius);
}
.fbb-rule-remove { position: absolute; top: 6px; right: 6px; min-height: 24px !important; padding: 0 6px !important; }

.fbb-issues { padding: 10px; color: var(--fb-color-danger); background: #fef2f2; border: 1px solid #fecaca; border-radius: var(--fb-radius); }
.fbb-issues ul { margin: 6px 0 0; padding-left: 18px; font-size: 12px; }
`;
