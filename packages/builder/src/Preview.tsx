import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FormDefinition } from '@form-builder/core';
import { FormRenderer } from '@form-builder/renderer';
import type { Zoom } from '@form-builder/ui-shared';
import { strings } from './strings.js';

interface Props {
  form: FormDefinition;
  zoom: Zoom;
  onZoom: (zoom: Zoom) => void;
}

/**
 * Pratinjau interaktif memakai renderer sungguhan (termasuk tampilan kertas dan zoom-nya),
 * jadi hasilnya sama dengan yang dilihat pengguna akhir.
 */
export function Preview({ form, zoom, onZoom }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const renderer = useRef<FormRenderer | undefined>(undefined);
  const latest = useRef({ zoom, onZoom });
  latest.current = { zoom, onZoom };
  const [note, setNote] = useState(false);

  useLayoutEffect(() => {
    setNote(false);
    const r = new FormRenderer(mount.current!, {
      schema: form,
      zoom: latest.current.zoom,
      onZoom: (z) => latest.current.onZoom(z),
      onSubmit: () => setNote(true),
    });
    renderer.current = r;
    return () => r.destroy();
  }, [form]);

  // Zoom milik builder; renderer hanya mengikutinya (tanpa menggambar ulang bila sudah sama).
  useLayoutEffect(() => {
    if (renderer.current && renderer.current.getZoom() !== zoom) renderer.current.setOptions({ zoom });
  }, [zoom]);

  return (
    <main class="fbb-preview">
      <p class="fb-desc fbb-preview-hint">{strings.previewHint}</p>
      <div class="fbb-preview-view" ref={mount} />
      {note && (
        <p class="fb-desc fbb-preview-hint" role="status">
          {strings.previewSubmitted}
        </p>
      )}
    </main>
  );
}
