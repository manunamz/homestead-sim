import { GRASS } from '../sim/pasture-rules';
import { $, el, fmt } from './dom';
import { isAq, isPa, state } from './state';
import { statusOf } from './tiles';

// fullscreen viewer
const wrap: Element | null = document.querySelector('.scene-wrap');
export function isFull(): boolean {
  return wrap!.classList.contains('viewer-full');
}
export function setFull(on: any): void {
  wrap!.classList.toggle('viewer-full', on);
  document.body.classList.toggle('viewer-locked', on);
  $('#hud').hidden = !on;
  if (on) {
    renderHud();
    wrap!.scrollIntoView?.({ block: 'start' });
    window.scrollTo(0, 0);
  }
}
export function renderHud(): void {
  if (!isFull()) return;
  const hud: any = $('#hud');
  const res: any = state.result;
  const t: any = state.t;
  hud.replaceChildren();
  const presetName: any =
    $('#preset').selectedOptions[0] && $('#preset').value !== ''
      ? $('#preset').selectedOptions[0].textContent
      : isAq()
        ? 'Aquarium'
        : 'Garden';
  hud.append(el('div', { class: 'hud-title', text: presetName }));
  if (!res) return;
  const S: any = res.series;
  const row: any = el('div', { class: 'hud-row' });
  const pill = (l: string, v: string, cls?: any): any =>
    row.append(
      el('span', {}, cls ? el('i', { class: 'dot ' + cls }) : null, l + ' ', el('b', { text: v })),
    );
  if (state.ledger && state.ledger.spent[t] != null)
    pill('Spent', '$' + fmt(state.ledger.spent[t], 0));
  if (isAq()) {
    const fn: number = S.fnh3[t] * 1000;
    pill(
      'NH₃',
      fmt(S.nh3[t], 2) + ' mg/L',
      statusOf(fn, [
        [5, 'good'],
        [20, 'warn'],
        [60, 'serious'],
        [1e9, 'critical'],
      ]),
    );
    pill(
      'NO₂',
      fmt(S.no2[t], 2),
      statusOf(S.no2[t], [
        [0.2, 'good'],
        [0.5, 'warn'],
        [2, 'serious'],
        [1e9, 'critical'],
      ]),
    );
    pill(
      'NO₃',
      fmt(S.no3[t], 0),
      statusOf(S.no3[t], [
        [20, 'good'],
        [40, 'warn'],
        [80, 'serious'],
        [1e9, 'critical'],
      ]),
    );
    pill(
      'O₂',
      fmt(S.o2[t], 0) + '%',
      statusOf(-S.o2[t], [
        [-85, 'good'],
        [-75, 'warn'],
        [-60, 'serious'],
        [0, 'critical'],
      ]),
    );
    pill(
      'Algae',
      fmt(S.algae[t], 0),
      statusOf(S.algae[t], [
        [20, 'good'],
        [40, 'warn'],
        [70, 'serious'],
        [101, 'critical'],
      ]),
    );
    pill(
      'Disease',
      fmt(S.disease[t], 0),
      statusOf(S.disease[t], [
        [20, 'good'],
        [40, 'warn'],
        [60, 'serious'],
        [101, 'critical'],
      ]),
    );
  } else if (isPa()) {
    const gp: any = S.paddocks[t][S.occupied[t]];
    pill(
      res.metrics.paddocks > 1 ? `Paddock ${S.occupied[t] + 1}` : 'Grass',
      fmt(gp, 0) + ' kg/ha',
      gp < GRASS.bare ? 'critical' : gp < GRASS.p2 ? 'warn' : gp > GRASS.p3 ? 'warn' : 'good',
    );
    pill(
      'Air',
      fmt(S.temp[t], 0) + ' °C',
      S.tmin[t] < -5 ? 'serious' : S.temp[t] > 32 ? 'serious' : 'good',
    );
    pill(
      'Worms',
      fmt(S.parasites[t], 0),
      statusOf(S.parasites[t], [
        [20, 'good'],
        [40, 'warn'],
        [70, 'serious'],
        [101, 'critical'],
      ]),
    );
    pill(
      'Disease',
      fmt(S.disease[t], 0),
      statusOf(S.disease[t], [
        [20, 'good'],
        [40, 'warn'],
        [70, 'serious'],
        [101, 'critical'],
      ]),
    );
    pill(
      'Lost',
      fmt(S.losses[t], 0),
      S.losses[t] === 0 ? 'good' : S.losses[t] < 4 ? 'warn' : 'critical',
    );
  } else {
    pill(
      'Soil water',
      fmt(S.moisture[t] * 100, 0) + '%',
      S.moisture[t] < 0.35 || S.moisture[t] > 1.05 ? 'serious' : 'good',
    );
    pill(
      'Air',
      fmt(S.temp[t], 0) + ' °C',
      S.tmin[t] < 0 ? 'critical' : S.temp[t] > 33 ? 'serious' : 'good',
    );
    pill(
      'N',
      fmt(S.nitrogen[t], 0),
      statusOf(-S.nitrogen[t], [
        [-30, 'good'],
        [-15, 'warn'],
        [0, 'serious'],
      ]),
    );
    pill(
      'Aphids',
      fmt(S.aphids[t], 0),
      statusOf(S.aphids[t], [
        [20, 'good'],
        [40, 'warn'],
        [70, 'serious'],
        [101, 'critical'],
      ]),
    );
    pill(
      'Bees',
      fmt(S.pollinators[t], 0),
      statusOf(-S.pollinators[t], [
        [-50, 'good'],
        [-30, 'warn'],
        [0, 'serious'],
      ]),
    );
  }
  hud.append(row);
  if (t >= Number($('#scrub').max)) {
    const sc: any = res.metrics.score;
    const cls: string = sc >= 80 ? 'good' : sc >= 60 ? 'warn' : sc >= 40 ? 'serious' : 'critical';
    const r2: any = el('div', { class: 'hud-row' });
    r2.append(
      el(
        'span',
        {},
        el('i', { class: 'dot ' + cls }),
        'Verdict ',
        el('b', {
          text:
            sc >= 80
              ? 'Stable'
              : sc >= 60
                ? 'Mostly balanced'
                : sc >= 40
                  ? 'Fragile'
                  : 'Unbalanced',
        }),
      ),
    );
    hud.append(r2);
  }
}
