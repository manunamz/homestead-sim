import { $, el } from './dom';
import { allStocked } from './roster';
import { MD, cur, speciesOf, state } from './state';

export function renderMatrix(): void {
  const box: any = $('#matrix');
  box.replaceChildren();
  const ids: any = state.order[state.mode].filter((id: any) => allStocked()[id] > 0);
  if (ids.length < 2) {
    box.append(
      el('div', { class: 'empty', text: 'Add two or more species to see how they get on.' }),
    );
    return;
  }
  const name = (id: any): any => speciesOf(id).name;
  const t: any = el('table');
  const hr: any = el('tr', {}, el('th'));
  ids.forEach((id: any) => hr.append(el('th', { class: 'col' }, el('span', { text: name(id) }))));
  t.append(el('thead', {}, hr));
  const tb: any = el('tbody');
  ids.forEach((a: any) => {
    const tr: any = el('tr', {}, el('th', { class: 'row', text: name(a) }));
    ids.forEach((b: any) => {
      const r: any = MD().compat(a, b, cur());
      const cell: any = el('i', {
        class: a === b && r.cls === 'n' ? 'self' : r.cls,
        title: `${name(a)} + ${name(b)}: ${r.why || 'no particular interaction'}`,
        tabindex: '0',
      });
      const show = (): void => {
        $('#matrix-hint').textContent =
          `${name(a)} + ${name(b)}: ${r.why || 'no particular interaction.'}`;
      };
      cell.addEventListener('pointerenter', show);
      cell.addEventListener('focus', show);
      tr.append(el('td', {}, cell));
    });
    tb.append(tr);
  });
  t.append(tb);
  box.append(t);
}
