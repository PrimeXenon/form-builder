import type { Actions, BuilderState } from './controller.js';
import { strings } from './strings.js';

export function Topbar({ state, actions }: { state: BuilderState; actions: Actions }) {
  const { mode } = state;
  return (
    <div class="fbb-topbar" role="toolbar" aria-label={strings.modeLabel}>
      <button type="button" class="fb-btn" disabled={!state.canUndo || mode !== 'edit'} onClick={actions.undo} title="Ctrl+Z">
        {strings.undo}
      </button>
      <button type="button" class="fb-btn" disabled={!state.canRedo || mode !== 'edit'} onClick={actions.redo} title="Ctrl+Shift+Z">
        {strings.redo}
      </button>
      <span class="fbb-spacer" />
      <div class="fbb-seg" role="group" aria-label={strings.modeLabel}>
        <button type="button" class="fb-btn" aria-pressed={mode === 'edit'} onClick={() => actions.setMode('edit')}>
          {strings.modeEdit}
        </button>
        <button type="button" class="fb-btn" aria-pressed={mode === 'preview'} onClick={() => actions.setMode('preview')}>
          {strings.modePreview}
        </button>
      </div>
      <span class="fbb-spacer" />
      <button type="button" class="fb-btn" onClick={actions.openJson}>
        {strings.json}
      </button>
    </div>
  );
}
