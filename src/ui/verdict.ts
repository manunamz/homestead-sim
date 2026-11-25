import { $, el, fmt } from './dom';
import { verdictOf } from './luck';
import { renderMoney } from './money';
import { renderRoles } from './roles';
import { MD, isAq, isPa, state } from './state';

export function renderVerdict(): void {
  renderMoney();
  const res: any = state.result;
  const m: any = res!.metrics;
  const cat: string[] = verdictOf(m);
  $('#score-cat').replaceChildren(...(cat[1] ? [el('i', { class: 'dot ' + cat[1] })] : []), cat[0]);
  /* plain-language summary: what held and the weakest point, instead of a score */
  const dims: any[][] = [
    [
      isAq() ? 'survival' : isPa() ? 'survival over the year' : 'survival to the end of the season',
      m.survival,
    ],
    [MD().sub2.toLowerCase(), isAq() ? m.health : isPa() ? m.output : m.yieldFrac],
    [MD().sub3.toLowerCase(), isPa() ? m.pastureHealth : m.stability],
  ].slice(0, m.noCrops ? 1 : 3);
  const gone: any = m.extinct && m.extinct.length,
    ds: any[][] = gone ? dims.slice(1) : dims,
    held: any[] = ds.filter(d => d[1] >= 0.85).map(d => d[0]),
    weak: any[][] = ds.filter(d => d[1] < 0.8).sort((a, b) => a[1] - b[1]);
  const list = (a: any): any => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  if (m.empty) {
    $('#score-why').textContent =
      'Add something to the system and run it. There is nothing to balance yet.';
    $('#subscores').replaceChildren();
    return;
  }
  $('#score-why').textContent = [
    m.noCrops
      ? 'Nothing here is grown for harvest, so this can be no better than mostly balanced.'
      : '',
    m.extinct && m.extinct.length
      ? `Lost entirely: ${m.extinct.join(', ')}. That alone counts heavily against it.`
      : '',
    held.length ? `Held up: ${list(held)}.` : '',
    weak.length
      ? `${gone ? 'Also weak' : 'Weakest point'}: ${weak[0][0]} (${fmt(weak[0][1] * 100, 0)}%).`
      : gone
        ? ''
        : 'Nothing stood out as weak.',
  ]
    .filter(Boolean)
    .join(' ');
  const sub: any = $('#subscores');
  sub.replaceChildren(
    el(
      'div',
      {},
      el('span', {
        text: isAq() ? 'Survival' : isPa() ? 'Survival over the year' : 'Survived the season',
      }),
      el('b', { text: fmt(m.survival * 100, 0) + '%' }),
    ),
    el(
      'div',
      {},
      el('span', { text: MD().sub2 }),
      el('b', { text: fmt((isAq() ? m.health : isPa() ? m.output : m.yieldFrac) * 100, 0) + '%' }),
    ),
    el(
      'div',
      {},
      el('span', { text: MD().sub3 }),
      el('b', { text: fmt((isPa() ? m.pastureHealth : m.stability) * 100, 0) + '%' }),
    ),
    el(
      'div',
      {},
      el('span', { text: 'Checklist (not scored)' }),
      el('b', {
        text: `${Object.values(m.roles).filter(Boolean).length}/${Object.keys(m.roles).length}`,
      }),
    ),
  );
  renderRoles(sub, state.result);
}
