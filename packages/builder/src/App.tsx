import { Canvas } from './Canvas.js';
import type { Actions, BuilderState } from './controller.js';
import { JsonDialog } from './JsonDialog.js';
import { Palette } from './Palette.js';
import { Panel } from './Panel.js';
import { Preview } from './Preview.js';
import { Topbar } from './Topbar.js';

export function App({ state, actions }: { state: BuilderState; actions: Actions }) {
  return (
    <div
      class="fbb"
      onKeyDown={(e) => {
        // Di kolom isian, Ctrl+Z milik browser (membatalkan ketikan); di luar itu milik riwayat builder.
        if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('input, textarea, select')) return;
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) actions.undo();
        else if ((key === 'z' && e.shiftKey) || key === 'y') actions.redo();
        else return;
        e.preventDefault();
      }}
    >
      <Topbar state={state} actions={actions} />
      {state.mode === 'edit' ? (
        <div class="fbb-body">
          <Palette actions={actions} />
          <Canvas state={state} actions={actions} />
          <Panel state={state} actions={actions} />
        </div>
      ) : (
        <div class="fbb-body fbb-body-single">
          <Preview form={state.form} zoom={state.zoom} onZoom={actions.setZoom} />
        </div>
      )}
      {state.jsonOpen && <JsonDialog state={state} actions={actions} />}
    </div>
  );
}
