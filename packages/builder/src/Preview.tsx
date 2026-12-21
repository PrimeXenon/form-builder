import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FormDefinition } from '@form-builder/core';
import { FormRenderer } from '@form-builder/renderer';
import { strings } from './strings.js';

/** Pratinjau interaktif memakai renderer sungguhan, jadi hasilnya sama dengan yang dilihat pengguna akhir. */
export function Preview({ form }: { form: FormDefinition }) {
  const mount = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState(false);

  useLayoutEffect(() => {
    setNote(false);
    const renderer = new FormRenderer(mount.current!, { schema: form, onSubmit: () => setNote(true) });
    return () => renderer.destroy();
  }, [form]);

  return (
    <main class="fbb-canvas">
      <p class="fb-desc fbb-preview-hint">{strings.previewHint}</p>
      <div class="fbb-paper">
        <div ref={mount} />
        {note && (
          <p class="fb-desc" role="status">
            {strings.previewSubmitted}
          </p>
        )}
      </div>
    </main>
  );
}
