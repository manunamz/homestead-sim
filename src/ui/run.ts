import { Scene3D } from '../scene/index';
import { moveNow, renderCharts } from './charts';
import { renderCompare } from './compare';
import { renderMatrix } from './compat';
import { $, fmt } from './dom';
import { dynamicFindings, renderFindings, renderLog } from './findings';
import { runRange } from './luck';
import { MD, cur, isAq, isPa, state } from './state';
import { renderTiles } from './tiles';
import { renderVerdict } from './verdict';
import { renderHud } from './viewer';

// ---------- change pipeline ----------
let debounce: any = null;
export function afterChange(force?: any) {
  renderStatic();
  Scene3D.sync();
  if (force || $('#autorun').checked) {
    clearTimeout(debounce);
    debounce = setTimeout(run, force ? 0 : 250);
  } else {
    $('#status-badge').textContent = 'Settings changed · run again';
  }
}
export function renderStatic() {
  renderMatrix();
  if (!state.result) renderFindings([]);
}

// ---------- run & playback ----------
export function run() {
  stopPlayback();
  Scene3D.sync();
  const c = cur();
  const w = state.weeks[state.mode];
  const res = MD().simulate(c, w);
  state.result = res;
  const n = (isAq() ? res.series.day : res.series.week).length;
  $('#scrub').max = n - 1;
  state.t = 0;
  renderCharts();
  renderVerdict();
  renderLog();
  renderFindings(dynamicFindings(res));
  renderCompare();
  runRange();
  $('#pause').disabled = false;
  startPlayback();
}
export function startPlayback() {
  const n = Number($('#scrub').max);
  if (state.speed === SPEED_SKIP) {
    state.t = n;
    tick();
    $('#status-badge').textContent = 'Finished';
    $('#pause').textContent = 'Replay';
    return;
  }
  state.playing = true;
  $('#pause').textContent = 'Pause';
  $('#fs-play').textContent = 'Pause';
  $('#status-badge').textContent = 'Running';
  const ms =
    (isAq() ? 45 : isPa() ? 200 : 280) /
    SPEED_MULT[state.speed] /
    Math.max(1, state.weeks[state.mode] / 52);
  /* long runs play faster */ clearInterval(state.timer);
  state.timer = setInterval(() => {
    if (state.t >= n) {
      stopPlayback();
      return;
    }
    if (Scene3D.holding()) return;
    /* hold while a notable event plays out */ state.t++;
    tick();
  }, ms);
}
export function stopPlayback() {
  state.playing = false;
  clearInterval(state.timer);
  $('#pause').textContent = 'Resume';
  $('#fs-play').textContent =
    state.result && state.t >= Number($('#scrub').max) ? 'Replay' : 'Resume';
  if (state.result)
    $('#status-badge').textContent = state.t >= Number($('#scrub').max) ? 'Finished' : 'Paused';
}
export function tick() {
  const res: any = state.result;
  if (!res) return;
  $('#scrub').value = state.t;
  const d = isAq() ? res.series.day[state.t] : res.series.week[state.t] * 7;
  $('#clock').textContent = isAq()
    ? `Week ${Math.floor(d / 7) + 1} · Day ${d}`
    : `Week ${res.series.week[state.t] + 1}`;
  $('#readings-when').textContent = isAq() ? `day ${d}` : `week ${res.series.week[state.t] + 1}`;
  renderTiles();
  moveNow();
  Scene3D.update();
  renderHud();
  $('#fs-play').textContent = state.playing
    ? 'Pause'
    : state.t >= Number($('#scrub').max)
      ? 'Replay'
      : 'Resume';
  if (state.t >= Number($('#scrub').max) && state.playing) stopPlayback();
}
export const MAX_WEEKS: Record<string, any> = { aquarium: 156, garden: 52, pasture: 312 },
  weeksText = (w: any) => (w > 52 ? `${w} weeks (${fmt(w / 52, 1)} years)` : `${w} weeks`);
export const SPEED_MULT = [0, 0.1, 0.25, 0.5, 1, 2, 4],
  SPEED_LABEL = ['', '0.1×', '0.25×', '0.5×', '1×', '2×', '4×', 'Skip to end'],
  SPEED_SKIP = 7;
export function setSpeed(v: number) {
  state.speed = v;
  $('#speed').value = v;
  $('#speed-val').textContent = SPEED_LABEL[v];
  $('#fs-speed').textContent = SPEED_LABEL[Math.min(v, SPEED_SKIP - 1)];
  if (state.playing) startPlayback();
}
