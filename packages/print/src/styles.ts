/** Aturan khusus cetak. Tampilan dasar tetap dari stylesheet bersama (`formCss`). */
export const printCss = /* css */ `
html, body { margin: 0; padding: 0; background: #fff; }

.fb-root { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

@media print {
  .fb-field, .fb-table tr, .fb-schema-error { break-inside: avoid; }
  .fb-section-title, .fb-title, .fb-label { break-after: avoid; }
  .fb-table thead { display: table-header-group; }
  .fb-table-wrap { overflow: visible; }
}
`;
