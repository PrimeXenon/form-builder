import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Issue } from '@form-builder/core';
import type { Actions, BuilderState } from './controller.js';
import { slug } from './slug.js';
import { strings } from './strings.js';

/** Impor dan ekspor skema: isi kotak teks = apa yang disalin/diunduh; "Terapkan" memuatnya ke builder. */
export function JsonDialog({ state, actions }: { state: BuilderState; actions: Actions }) {
  const [text, setText] = useState(() => JSON.stringify(state.form, null, 2));
  const [issues, setIssues] = useState<Issue[]>([]);
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => area.current?.focus(), []);

  const apply = () => setIssues(actions.importJson(text) ?? []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      area.current?.select();
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.form.title.trim() ? slug(state.form.title, 'form') : 'form'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div class="fbb-modal" onClick={(e) => e.stopPropagation()}>
      <div
        class="fbb-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fbb-json-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            actions.closeJson();
          }
        }}
      >
        <h3 id="fbb-json-title" class="fbb-heading">
          {strings.jsonTitle}
        </h3>
        <p class="fb-desc">{strings.jsonHint}</p>
        <textarea
          ref={area}
          class="fb-textarea fbb-json"
          aria-label={strings.jsonText}
          spellcheck={false}
          value={text}
          onInput={(e) => {
            setText(e.currentTarget.value);
            setCopied(false);
          }}
        />
        {issues.length > 0 && (
          <div class="fbb-issues" role="alert">
            <ul>
              {issues.map((i, n) => (
                <li key={n}>
                  {i.path && <code>{i.path}</code>} {i.message}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div class="fb-actions">
          <button type="button" class="fb-btn fb-btn-primary" onClick={apply}>
            {strings.jsonApply}
          </button>
          <button type="button" class="fb-btn" onClick={copy}>
            {copied ? strings.jsonCopied : strings.jsonCopy}
          </button>
          <button type="button" class="fb-btn" onClick={download}>
            {strings.jsonDownload}
          </button>
          <button type="button" class="fb-btn" onClick={() => file.current?.click()}>
            {strings.jsonOpenFile}
          </button>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const picked = e.currentTarget.files?.[0];
              if (picked) setText(await picked.text());
              e.currentTarget.value = '';
            }}
          />
          <span class="fbb-spacer" />
          <button type="button" class="fb-btn" onClick={actions.closeJson}>
            {strings.jsonClose}
          </button>
        </div>
      </div>
    </div>
  );
}
