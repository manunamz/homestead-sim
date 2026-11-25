import { ledger } from '../money/ledger';
import { $, el } from './dom';
import { money } from './money';
import { MD, book, cur, state } from './state';

// ---------- many kinds of luck: the same setup over 20 seeds, run in small slices so the page stays responsive ----------
export const verdictOf = (m: any) =>
  m.empty
    ? ['Nothing here yet', '']
    : m.score >= 80
      ? ['Stable ecosystem', 'good']
      : m.score >= 60
        ? ['Mostly balanced', 'warn']
        : m.score >= 40
          ? ['Fragile', 'serious']
          : ['Unbalanced', 'critical'];
let rangeJob = 0;
export function runRange() {
  const job = ++rangeJob,
    box = $('#range');
  const res: any = state.result;
  if (!res || res.metrics.empty) {
    box.replaceChildren();
    return;
  }
  const mode = state.mode,
    c = { ...cur() },
    w = state.weeks[mode],
    N = 20,
    out: any[] = [],
    seed0 = state.seed;
  box.replaceChildren(el('p', { class: 'hint', text: 'Trying 20 runs with different luck…' }));
  const step = () => {
    if (job !== rangeJob || mode !== state.mode) return;
    const t0 = performance.now();
    while (out.length < N && performance.now() - t0 < 14) {
      const keep = state.seed;
      state.seed = out.length * 7919 + 13;
      let r;
      try {
        r = MD().simulate(c, w);
      } finally {
        state.seed = keep;
      }
      out.push({ cat: verdictOf(r.metrics)[1], net: ledger(r, c, book()).net });
    }
    if (out.length < N) {
      setTimeout(step, 30);
      return;
    }
    const cats = [
      ['good', 'Stable'],
      ['warn', 'Mostly balanced'],
      ['serious', 'Fragile'],
      ['critical', 'Unbalanced'],
    ]
      .map(([k, l]) => [k, l, out.filter(o => o.cat === k).length])
      .filter(x => x[2]);
    const nets = out.map(o => o.net).sort((a, b) => a - b),
      lo = nets[1],
      hi = nets[N - 2],
      mid = (nets[9] + nets[10]) / 2;
    state.range = { cats, lo, hi, mid };
    box.replaceChildren(
      el('h3', { text: 'The same plan, 20 times over' }),
      el(
        'div',
        {
          class: 'range-bar',
          role: 'img',
          'aria-label': cats.map(x => `${x[1]} ${x[2]} of 20`).join(', '),
        },
        ...cats.map(([k, , n]) => el('i', { class: k, style: `flex:${n}` })),
      ),
      el(
        'p',
        {},
        ...cats.map(([k, l, n]) =>
          el('span', { class: 'range-k' }, el('i', { class: 'dot ' + k }), `${l} ${n}`),
        ),
      ),
      el('p', {
        class: 'hint',
        text: `Net money: usually ${money(lo)} to ${money(hi)}, middle ${money(mid)}. ${cats.length > 1 ? 'Luck alone can change the verdict, so compare plans on the spread and not on one run.' : 'Luck does not change this verdict.'}`,
      }),
    );
  };
  setTimeout(step, 400);
}
