import { fmtCond } from './conditions';
import { $, el, fmt } from './dom';
import { verdictOf } from './luck';
import { money } from './money';
import { allStocked } from './roster';
import { MD, cur, isAq, isPa, speciesOf, state } from './state';

// compare: keep one run and see the next beside it
export function snapshot(): any {
  const r: any = state.result,
    L: any = state.ledger,
    m: any = r!.metrics;
  return {
    mode: state.mode,
    cond: { ...cur() },
    stock: { ...allStocked() },
    weeks: state.weeks[state.mode],
    name: $('#preset').value !== '' ? MD().presets[$('#preset').value].name : 'Your setup',
    cat: verdictOf(m),
    rows: [
      ['Survival', m.survival * 100, '%'],
      [MD().sub2, (isAq() ? m.health : isPa() ? m.output : m.yieldFrac) * 100, '%'],
      [MD().sub3, (isPa() ? m.pastureHealth : m.stability) * 100, '%'],
      ...[
        ['Running costs', L.runTotal],
        ['Worth of produce', L.incomeTotal],
        ['Net', L.net],
      ].map(([l, v]) =>
        isAq() || isPa() ? [l + ' a year', v / Math.max(L.years, 0.02), '$'] : [l, v, '$'],
      ),
      ['Setup', L.setupTotal, '$'],
    ],
  };
}
export function renderCompare(): void {
  const box: any = $('#compare'),
    A: any = state.pinned;
  if (!A || !state.result || A.mode !== state.mode) {
    box.hidden = true;
    return;
  }
  const B: any = snapshot();
  box.hidden = false;
  const show = (v: number, u: string): string => (u === '$' ? money(v) : fmt(v, 0) + u);
  const nm = (id: string): any => (speciesOf(id) || {}).name || id;
  const defs: any = MD().conditions,
    lab = (d: any, v: any): any =>
      d.opts
        ? (d.opts.find((o: any) => o[0] === v) || [])[1] || v
        : d.type === 'toggle'
          ? v
            ? 'on'
            : 'off'
          : fmtCond(d, v);
  const diff: any[] = [
    ...defs
      .filter((d: any) => A.cond[d.id] !== B.cond[d.id])
      .map((d: any) => [d.label, lab(d, A.cond[d.id]), lab(d, B.cond[d.id])]),
    ...[...new Set([...Object.keys(A.stock), ...Object.keys(B.stock)])]
      .filter(k => (A.stock[k] || 0) !== (B.stock[k] || 0))
      .map(k => [nm(k), String(A.stock[k] || 0), String(B.stock[k] || 0)]),
    ...(A.weeks !== B.weeks ? [['Weeks', String(A.weeks), String(B.weeks)]] : []),
  ];
  const row = (h: string, a: any, b: any, c?: any): any =>
    el(
      'tr',
      {},
      el('th', { scope: 'row', text: h }),
      el('td', { text: a }),
      el('td', { text: b }),
      el('td', { text: c || '' }),
    );
  $('#compare-body').replaceChildren(
    el(
      'div',
      { class: 'table-view' },
      el(
        'table',
        {},
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            el('th', { text: '' }),
            el('th', { text: 'Kept run' }),
            el('th', { text: 'This run' }),
            el('th', { text: 'Change' }),
          ),
        ),
        el(
          'tbody',
          {},
          row('Verdict', A.cat[0], B.cat[0]),
          ...A.rows.map(([l, v, u]: any, i: any) => {
            const d: number = B.rows[i][1] - v;
            return row(
              l,
              show(v, u),
              show(B.rows[i][1], u),
              Math.abs(d) < 0.5 ? 'same' : (d > 0 ? '+' : '') + show(d, u),
            );
          }),
          ...(diff.length
            ? [
              el(
                'tr',
                {},
                el('th', { colspan: '4', scope: 'rowgroup', text: 'What you changed' }),
              ),
            ]
            : []),
          ...diff.map((d: any) => row(d[0], d[1], d[2])),
        ),
      ),
    ),
    el('p', {
      class: 'hint',
      text: diff.length ? '' : 'Same settings so far. Change something to compare.',
    }),
  );
}
