import type { ComponentChildren, HTMLAttributes } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { findPaper, pageSize, type PageSettings } from '@form-builder/core';
import { defaultStrings, formatMm, type Strings } from './strings.js';
import { MAX_ZOOM, MIN_ZOOM, MM_TO_PX, fitScale, stepZoom, type Zoom } from './zoom.js';

/** Ruang di sekeliling lembar (px); harus sama dengan `.fb-stage` di `viewerCss`. */
const STAGE_PADDING = 24;

export interface PaperViewerProps {
  /** Kertas dari skema (`form.page`); nilai kosong memakai bawaan. */
  page?: Partial<PageSettings>;
  zoom: Zoom;
  onZoom: (zoom: Zoom) => void;
  strings?: Strings;
  /** Kelas tambahan pada elemen terluar (mis. `fbb-canvas`). */
  class?: string;
  /** Kelas tambahan pada lembar kertas. */
  sheetClass?: string;
  /** Atribut/handler untuk elemen terluar (toolbar zoom ada di dalamnya). */
  rootProps?: HTMLAttributes<HTMLDivElement>;
  children: ComponentChildren;
}

/**
 * Tampilan ala PDF viewer: lembar kertas selebar ukuran sebenarnya di atas latar abu-abu, dengan toolbar zoom.
 * Memakai `zoom` CSS pada lembar (bukan `transform`) agar tata letak ikut diskalakan dan area gulir benar;
 * isi lembar tetap dihitung pada lebar kertas, jadi pemenggalan baris sama di semua zoom.
 */
export function PaperViewer(props: PaperViewerProps) {
  const strings = props.strings ?? defaultStrings;
  const { width, height, margin } = pageSize(props.page);
  const sheetPx = width * MM_TO_PX;

  const scroll = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const measure = () => setAvailable(el.clientWidth - STAGE_PADDING * 2);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = props.zoom === 'fit' ? fitScale(available, sheetPx) : props.zoom;
  const paper = findPaper(props.page?.paper);

  const step = (direction: 1 | -1) => props.onZoom(stepZoom(scale, direction));

  return (
    <div {...props.rootProps} class={['fb-viewer', props.class].filter(Boolean).join(' ')}>
      <div class="fb-zoombar" role="toolbar" aria-label={strings.zoomLabel}>
        <span class="fb-zoombar-paper">
          {paper.id} · {formatMm(width)} × {formatMm(height)} mm
        </span>
        <span class="fb-zoombar-spacer" />
        <button type="button" class="fb-btn" aria-label={strings.zoomOut} title={strings.zoomOut} disabled={scale <= MIN_ZOOM + 0.001} onClick={() => step(-1)}>
          −
        </button>
        <button type="button" class="fb-btn fb-zoom-value" title={strings.zoomReset} onClick={() => props.onZoom(1)}>
          {Math.round(scale * 100)}%
        </button>
        <button type="button" class="fb-btn" aria-label={strings.zoomIn} title={strings.zoomIn} disabled={scale >= MAX_ZOOM - 0.001} onClick={() => step(1)}>
          +
        </button>
        <button type="button" class="fb-btn" aria-pressed={props.zoom === 'fit'} onClick={() => props.onZoom('fit')}>
          {strings.zoomFit}
        </button>
      </div>
      <div
        ref={scroll}
        class="fb-scroll"
        onWheel={(e) => {
          // Ctrl/⌘ + roda = zoom, seperti PDF viewer; tanpa tombol itu roda tetap menggulir.
          if (!(e.ctrlKey || e.metaKey) || e.deltaY === 0) return;
          e.preventDefault();
          step(e.deltaY < 0 ? 1 : -1);
        }}
      >
        <div class="fb-stage">
          <div
            class={['fb-sheet', props.sheetClass].filter(Boolean).join(' ')}
            style={`width:${width}mm;min-height:${height}mm;padding:${margin}mm;--fb-margin:${margin}mm;zoom:${scale}`}
          >
            {props.children}
          </div>
        </div>
      </div>
    </div>
  );
}
