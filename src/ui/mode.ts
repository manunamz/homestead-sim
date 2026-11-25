import { Scene3D } from '../scene/index';
import { renderConditions, renderPresets } from './conditions';
import { $, el } from './dom';
import { allStocked, renderRoster } from './roster';
import { MAX_WEEKS, renderStatic, run, stopPlayback, weeksText } from './run';
import { MD, state } from './state';
import { renderTiles } from './tiles';

function renderNotes() {
  const box = $('#notes');
  box.replaceChildren(...MD().notes.map(([h, b]: any) => el('p', {}, el('b', { text: h + '. ' }), b)));
}

// ---------- mode switching ----------
export function setMode(mode: string) {
  stopPlayback();
  state.mode = mode;
  state.result = null;
  document.documentElement.setAttribute('data-mode', mode);
  document
    .querySelectorAll('.modes button')
    .forEach((b: any) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  if (location.hash !== '#' + mode) history.replaceState(null, '', '#' + mode);
  $('#weeks').max = MAX_WEEKS[mode];
  $('#weeks').value = state.weeks[mode];
  $('#weeks-val').textContent = weeksText(state.weeks[mode]);
  $('#clock').textContent = MD().clock0;
  $('#status-badge').textContent = 'Not run yet';
  $('#scrub').max = 0;
  $('#scrub').value = 0;
  $('#pause').disabled = true;
  renderPresets();
  renderConditions();
  renderRoster();
  renderNotes();
  renderTiles();
  $('#charts').replaceChildren();
  $('#table-view').replaceChildren();
  $('#log').replaceChildren();
  $('#money-strip').hidden = true;
  $('#money').replaceChildren(
    el('div', { class: 'empty', text: 'Run the simulation to see the bill.' }),
  );
  $('#score-cat').textContent = 'Run the simulation';
  $('#score-why').textContent =
    'The verdict looks at survival, health, how steady the key readings stayed, and output. The checklist explains, it does not score.';
  $('#subscores').replaceChildren();
  Scene3D.setMode(mode);
  renderStatic();
  if (Object.keys(allStocked()).length) run();
}
