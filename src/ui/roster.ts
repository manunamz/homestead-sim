import { AQ_ANIMALS, AQ_PLANTS } from '../data/aquarium';
import { GARDEN_GROUPS, GARDEN_PLANTS } from '../data/garden';
import { PASTURE_ANIMALS } from '../data/pasture';
import { AQ_P } from '../sim/lookup';
import { $, el } from './dom';
import { afterChange } from './run';
import { MD, colorFor, isAq, isPa, speciesOf, state } from './state';

// roster & picker
function reqText(sp: any): string {
  if (isPa())
    // eslint-disable-next-line hard/max-len, @stylistic/max-len -- one whole message
    return `${sp.au} animal units · ${sp.dm} kg grass/day · group of ${sp.social}+ · ${sp.cold} to ${sp.heat} °C${sp.coop ? ' · needs a coop' : sp.shelter ? ' · needs shelter' : ''}${sp.guard && !sp.alarm ? ' · guardian' : ''}`;
  if (isAq()) {
    if (sp.cm !== undefined)
      // eslint-disable-next-line hard/max-len, @stylistic/max-len -- one whole message
      return `${sp.temp[0]}–${sp.temp[1]} °C · pH ${sp.ph[0]}–${sp.ph[1]} · GH ${sp.gh[0]}–${sp.gh[1]}${sp.school > 1 ? ' · group of ' + sp.school + '+' : ''} · ${sp.minL} L+ · ${sp.cm} cm adult`;
    return `${sp.light} light · ${sp.temp[0]}–${sp.temp[1]} °C${sp.co2 >= 0.5 ? ' · needs CO₂' : ''}${sp.floating ? ' · floating' : ''}`;
  }
  // eslint-disable-next-line hard/max-len, @stylistic/max-len -- one whole message
  return `${sp.sun} h sun · ${sp.water < 0.45 ? 'dry' : sp.water < 0.65 ? 'moderate' : 'moist'} soil · pH ${sp.ph[0]}–${sp.ph[1]} · ${sp.mat} wk${sp.frost >= 0 ? ' · frost-tender' : ''}${sp.poll >= 0.5 ? ' · needs bees' : ''}${sp.n < 0 ? ' · fixes N' : sp.n >= 3 ? ' · heavy feeder' : ''}`;
}
export function allStocked(): any {
  return isAq() ? { ...state.stock.aquarium, ...state.plants.aquarium } : state.stock[state.mode];
}
function setCount(id: string, n: number): void {
  n = Math.max(0, Math.min(400, Math.round(n) || 0));
  const bag: any = isAq() && AQ_P[id] ? state.plants.aquarium : state.stock[state.mode];
  if (n === 0) {
    delete bag[id];
    state.order[state.mode] = state.order[state.mode].filter((x: any) => x !== id);
  } else {
    if (!(id in bag)) state.order[state.mode].push(id);
    bag[id] = n;
  }
  renderRoster();
  afterChange();
}
function defaultCount(sp: any): number {
  if (isPa()) return sp.id === 'hen' ? 6 : sp.id === 'sheep' ? 6 : Math.max(1, sp.social);
  if (isAq()) return sp.cm !== undefined ? Math.max(1, sp.school) : sp.floating ? 3 : 2;
  return Math.max(1, Math.min(20, Math.round(0.6 / sp.area)));
}
export function renderRoster(): void {
  const r: any = $('#roster');
  r.replaceChildren();
  const bag: any = allStocked();
  const ids: any = state.order[state.mode].filter((id: any) => bag[id] > 0);
  $('#roster-title').textContent = MD().rosterTitle;
  $('#roster-count').textContent = `${ids.length} species`;
  if (!ids.length) r.append(el('div', { class: 'empty', text: MD().empty }));
  ids.forEach((id: any) => {
    const sp: any = speciesOf(id);
    const n: any = bag[id];
    const inp: any = el('input', {
      type: 'number',
      min: 0,
      max: 400,
      value: n,
      'aria-label': sp.name + ' count',
    });
    inp.addEventListener('change', () => setCount(id, Number(inp.value)));
    r.append(
      el(
        'div',
        { class: 'row' },
        el('span', { class: 'sw', style: `background:${colorFor(id)}` }),
        el('div', { class: 'nm', title: sp.note }, sp.name, el('small', { text: reqText(sp) })),
        el(
          'div',
          { class: 'step' },
          el('button', {
            type: 'button',
            text: '−',
            'aria-label': 'fewer',
            onclick: (): void => setCount(id, n - 1),
          }),
          inp,
          el('button', {
            type: 'button',
            text: '+',
            'aria-label': 'more',
            onclick: (): void => setCount(id, n + 1),
          }),
        ),
        el('button', {
          class: 'x',
          type: 'button',
          text: '×',
          'aria-label': 'remove ' + sp.name,
          onclick: (): void => setCount(id, 0),
        }),
      ),
    );
  });
  const pk: any = $('#picker');
  pk.replaceChildren();
  const AQ_GROUPS: string[] = [
    'Tetras & rasboras',
    'Barbs, danios & minnows',
    'Livebearers',
    'Gouramis & bettas',
    'Cichlids',
    'Catfish & loaches',
    'Rainbowfish & oddballs',
    'Coldwater & pond',
    'Frogs & axolotls',
    'Shrimp & crayfish',
    'Snails',
  ];
  const AQP_GROUPS: string[] = [
    'Epiphytes & mosses',
    'Rooted plants',
    'Stem plants',
    'Floating plants',
    'Carpets',
  ];
  const PA_GROUPS: string[] = [
    'Cattle',
    'Sheep & goats',
    'Camelids',
    'Equines',
    'Pigs',
    'Poultry',
    'Small stock',
    'Guardians & helpers',
  ];
  const groups: any = isAq()
                     ? [
                       ...AQ_GROUPS.map(g => [g, AQ_ANIMALS.filter(a => a.grp === g)]),
                       ...AQP_GROUPS.map(g => ['Plants: ' + g, AQ_PLANTS.filter(p => p.grp === g)]),
                     ]
                     : isPa()
                     ? PA_GROUPS.map(g => [g, PASTURE_ANIMALS.filter(a => a.grp === g)])
                     : GARDEN_GROUPS.map(g => [g, GARDEN_PLANTS.filter(p => p.grp === g)]);
  const search: any = el('input', {
    type: 'search',
    id: 'picker-search',
    placeholder: MD().search,
    'aria-label': 'Search species',
    value: state.search || '',
  });
  search.addEventListener('input', () => {
    state.search = search.value;
    const q: any = search.value.trim().toLowerCase();
    pk.querySelectorAll('.chip').forEach((c: any) => {
      c.hidden = !!q && !c.dataset.name.includes(q);
    });
    pk.querySelectorAll('.group-title').forEach((t: any) => {
      let any: boolean = false;
      const n: any = t.nextElementSibling;
      if (n) any = [...n.children].some(c => !c.hidden);
      t.hidden = !any;
      if (n) n.hidden = !any;
    });
  });
  pk.append(search);
  groups.forEach(([title, list]: any) => {
    if (!list.length) return;
    pk.append(el('div', { class: 'group-title', text: title }));
    const chips: any = el('div', { class: 'chips' });
    (list as any).forEach((sp: any) => {
      const inBag: boolean = bag[sp.id] > 0;
      chips.append(
        el(
          'button',
          {
            type: 'button',
            class: 'chip',
            'data-in': inBag ? '1' : '0',
            'data-name': sp.name.toLowerCase(),
            title: sp.note + '\n' + reqText(sp),
            onclick: (): void => {
              if (inBag) setCount(sp.id, 0);
              else setCount(sp.id, defaultCount(sp));
            },
          },
          el('span', { class: 'sw', style: inBag ? `background:${colorFor(sp.id)}` : '' }),
          sp.name,
        ),
      );
    });
    pk.append(chips);
  });
  if (state.search) {
    search.dispatchEvent(new Event('input'));
  }
}
