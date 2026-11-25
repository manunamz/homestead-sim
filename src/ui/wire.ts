import { renderCompare, snapshot } from './compare';
import { loadPreset, renderConditions } from './conditions';
import { $, defaults } from './dom';
import { setMode } from './mode';
import { renderPrices } from './prices';
import {
  SPEED_SKIP,
  afterChange,
  run,
  setSpeed,
  startPlayback,
  stopPlayback,
  tick,
  weeksText,
} from './run';
import { applySimple, setSimple } from './simple';
import { MD, MODES, state } from './state';
import { isFull, setFull } from './viewer';

export function wire(): void {
  $('#preset').addEventListener('change', () => {
    const p: any = MD().presets[$('#preset').value];
    $('#preset-blurb').textContent = p ? p.blurb : '';
  });
  $('#preset-load').addEventListener('click', () => {
    const p: any = MD().presets[$('#preset').value];
    if (!p) return;
    loadPreset(p);
  });
  $('#cond-reset').addEventListener('click', () => {
    state.cond[state.mode] = defaults(MD().conditions);
    renderConditions();
    afterChange();
  });
  $('#scrub').addEventListener('input', () => {
    stopPlayback();
    state.t = Number($('#scrub').value);
    tick();
  });
  $('#fs-btn').addEventListener('pointerdown', (e: any) => e.stopPropagation());
  $('#fs-btn').addEventListener('click', (e: any) => {
    e.stopPropagation();
    setFull(!isFull());
  });
  $('#fs-exit').addEventListener('click', () => setFull(false));

  document.addEventListener('keydown', e => {
    if (!isFull()) return;
    if (e.key === 'Escape') setFull(false);
    if (e.key === ' ' && !/INPUT|SELECT|BUTTON/.test(document.activeElement!.tagName)) {
      e.preventDefault();
      $('#pause').click();
    }
  });
  $('#fs-play').addEventListener('click', () => $('#pause').click());
  $('#run').addEventListener('click', () => run());
  $('#keep').addEventListener('click', () => {
    if (!state.result) return;
    state.pinned = snapshot();
    renderCompare();
    $('#status-badge').textContent = 'Kept';
  });
  $('#compare-clear').addEventListener('click', () => {
    state.pinned = null;
    renderCompare();
  });
  $('#view-simple').addEventListener('click', () => setSimple(true));
  $('#view-full').addEventListener('click', () => setSimple(false));
  renderPrices();
  applySimple();
  $('#pause').addEventListener('click', () => {
    if (state.playing) stopPlayback();
    else {
      if (state.t >= Number($('#scrub').max)) state.t = 0;
      startPlayback();
    }
  });
  $('#reroll').addEventListener('click', () => {
    state.seed = Math.floor(Math.random() * 1e6) + 1;
    run();
  });
  $('#weeks').addEventListener('input', () => {
    state.weeks[state.mode] = Number($('#weeks').value);
    $('#weeks-val').textContent = weeksText(state.weeks[state.mode]);
    afterChange();
  });
  $('#speed').addEventListener('input', () => setSpeed(Number($('#speed').value)));
  $('#money-more').addEventListener('click', () => {
    const p: Element | null = document.querySelector('.money-panel');
    p!.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#fs-speed').addEventListener('click', (e: any) => {
    e.stopPropagation();
    setSpeed(state.speed >= SPEED_SKIP - 1 ? 1 : state.speed + 1);
  });
  setSpeed(4);
  $('#table-toggle').addEventListener('change', () => {
    $('#table-view').hidden = !$('#table-toggle').checked;
    $('#charts').hidden = $('#table-toggle').checked;
  });
  document
    .querySelectorAll('.modes button')
    .forEach((b: any) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  window.addEventListener('hashchange', () => {
    const h: string = location.hash.replace('#', '');
    if (MODES[h] && h !== state.mode) setMode(h);
  });
}
