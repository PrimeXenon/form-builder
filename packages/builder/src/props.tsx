import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

export function Row({ label, hint, children, id }: { label: string; hint?: string; children: ComponentChildren; id?: string }) {
  return (
    <div class="fbb-row">
      <label class="fb-label" for={id}>
        {label}
      </label>
      {children}
      {hint && <p class="fb-desc">{hint}</p>}
    </div>
  );
}

export function TextRow(p: { label: string; value: string | undefined; onInput: (v: string) => void; placeholder?: string; id: string; multiline?: boolean }) {
  return (
    <Row label={p.label} id={p.id}>
      {p.multiline ? (
        <textarea class="fb-textarea" id={p.id} rows={3} value={p.value ?? ''} onInput={(e) => p.onInput(e.currentTarget.value)} />
      ) : (
        <input class="fb-input" id={p.id} type="text" value={p.value ?? ''} placeholder={p.placeholder} onInput={(e) => p.onInput(e.currentTarget.value)} />
      )}
    </Row>
  );
}

/** Input angka opsional: kosong → `undefined`. Nilai disinkronkan manual agar ketikan seperti "1." tidak terhapus. */
export function NumberRow(p: { label: string; value: number | undefined; onInput: (v: number | undefined) => void; id: string; min?: number }) {
  const want = p.value === undefined ? '' : String(p.value);
  return (
    <Row label={p.label} id={p.id}>
      <input
        class="fb-input"
        id={p.id}
        type="number"
        min={p.min}
        ref={(el) => {
          if (el && el.value !== want && !(el.value !== '' && Number(el.value) === p.value)) el.value = want;
        }}
        onInput={(e) => {
          const raw = e.currentTarget.value;
          const n = Number(raw);
          p.onInput(raw === '' || Number.isNaN(n) ? undefined : n);
        }}
      />
    </Row>
  );
}

export function DateRow(p: { label: string; value: string | undefined; onInput: (v: string | undefined) => void; id: string }) {
  return (
    <Row label={p.label} id={p.id}>
      <input class="fb-input" id={p.id} type="date" value={p.value ?? ''} onInput={(e) => p.onInput(e.currentTarget.value || undefined)} />
    </Row>
  );
}

export function CheckRow(p: { label: string; value: boolean | undefined; onInput: (v: boolean | undefined) => void; id: string }) {
  return (
    <div class="fbb-row">
      <label class="fb-check">
        <input id={p.id} type="checkbox" checked={p.value === true} onChange={(e) => p.onInput(e.currentTarget.checked ? true : undefined)} />
        <span>{p.label}</span>
      </label>
    </div>
  );
}

/** Input id: ditulis ke draf dulu, lalu diterapkan saat Enter atau blur. Pesan error ditampilkan bila ditolak. */
export function IdRow(p: { label: string; hint: string; value: string; onCommit: (v: string) => string | undefined; id: string }) {
  const [draft, setDraft] = useState(p.value);
  const [error, setError] = useState<string | undefined>();
  const commit = () => {
    if (draft === p.value) return setError(undefined);
    setError(p.onCommit(draft));
  };
  return (
    <Row label={p.label} id={p.id} hint={p.hint}>
      <input
        class="fb-input"
        id={p.id}
        type="text"
        value={draft}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${p.id}-err` : undefined}
        onInput={(e) => setDraft(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
          if (e.key === 'Escape') {
            setDraft(p.value);
            setError(undefined);
          }
        }}
      />
      {error && (
        <p class="fb-error" id={`${p.id}-err`} role="alert">
          {error}
        </p>
      )}
    </Row>
  );
}
