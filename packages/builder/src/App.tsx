import { Canvas } from './Canvas.js';
import type { Actions, BuilderState } from './controller.js';
import { Palette } from './Palette.js';
import { Panel } from './Panel.js';

export function App({ state, actions }: { state: BuilderState; actions: Actions }) {
  return (
    <div class="fbb">
      <Palette onAdd={actions.add} />
      <Canvas state={state} actions={actions} />
      <Panel state={state} actions={actions} />
    </div>
  );
}
