import type { PriceBook } from '../money/types';
import { MONEY_DEFAULTS, PRICES } from '../money/prices';
import { GP, PA } from '../sim/lookup';
import { moveNow, renderCharts } from './charts';
import { $, LS, el, fmt } from './dom';
import { runRange } from './luck';
import { renderMoney } from './money';
import { book, state } from './state';
import { renderTiles } from './tiles';

const VALUE_AS: string[][] = [
  ['home', 'What we would use, then sell the rest'],
  ['shop', 'Shop price for all of it'],
  ['sell', 'What it would sell for'],
];
let moneyTimer: any = null;
function moneyChanged(): void {
  LS.set('money', state.money);
  clearTimeout(moneyTimer);
  moneyTimer = setTimeout(() => {
    if (state.result) {
      renderMoney();
      renderCharts();
      renderTiles();
      moveNow();
      runRange();
    }
    renderPriceHints();
  }, 200);
}
function numField(id: string, label: string, value: any, opt: any, on: any): any {
  const inp: any = el('input', {
    type: 'number',
    id,
    min: opt.min ?? 0,
    max: opt.max ?? 1e6,
    step: opt.step ?? 0.01,
    value: String(value),
    inputmode: 'decimal',
  });
  inp.addEventListener('input', () => {
    const v: number = parseFloat(inp.value);
    if (isFinite(v) && v >= (opt.min ?? 0)) on(v);
  });
  return el(
    'label',
    { class: 'num', for: id },
    el('span', {}, label),
    inp,
    opt.unit ? el('small', { text: opt.unit }) : null,
  );
}
function renderPriceHints(): void {
  const b: PriceBook = book();
  const n: any = $('#price-scale');
  if (n)
    n.textContent =
      Math.abs(b.scale - 1) < 0.005
        ? 'All prices at their defaults.'
        : `Prices you have not set are ${b.scale > 1 ? 'up' : 'down'} ${fmt(Math.abs(b.scale - 1) * 100, 0)}% on the defaults.`;
  document.querySelectorAll('#price-list input[data-k]').forEach((i: any) => {
    if (state.money.over[i.dataset.k] == null) i.placeholder = b.p(i.dataset.k).toFixed(2);
  });
}
export function renderPrices(): void {
  const m: any = state.money,
    box: any = $('#prices');
  box.replaceChildren(
    numField(
      'pr-anchor',
      '50 lb bag of layer feed',
      m.anchor,
      { min: 1, step: 0.5, unit: '$ at your store' },
      (v: any) => {
        m.anchor = v;
        moneyChanged();
      },
    ),
    el('p', {
      class: 'hint',
      text: 'One number to set your local prices. Every price below follows it in proportion, so it '
          + 'stands in for region and inflation. It is an approximation: cattle or power may move '
          + 'differently, and you can set those yourself.',
    }),
    el('p', { class: 'hint', id: 'price-scale' }),
    ((): any => {
      const sel: any = el('select', { id: 'pr-value' });
      VALUE_AS.forEach(([v, l]) => sel.append(el('option', { value: v, text: l })));
      sel.value = m.value;
      sel.addEventListener('change', () => {
        m.value = sel.value;
        moneyChanged();
      });
      return el(
        'label',
        { class: 'num wide', for: 'pr-value' },
        el('span', { text: 'Value produce at' }),
        sel,
      );
    })(),
    numField('pr-people', 'People in the household', m.people, { min: 0, max: 50, step: 1 }, (v: any) => {
      m.people = v;
      moneyChanged();
    }),
    el(
      'details',
      { id: 'price-more' },
      el('summary', { text: 'Labor, land, inflation and wear' }),
      numField(
        'pr-infl',
        'Inflation since November 2026',
        m.inflation,
        { min: -50, max: 500, step: 1, unit: '%' },
        (v: any) => {
          m.inflation = v;
          moneyChanged();
        },
      ),
      numField('pr-wage', 'Your time', m.wage, { step: 1, unit: '$/hour' }, (v: any) => {
        m.wage = v;
        moneyChanged();
      }),
      numField('pr-rent', 'Land rent', m.rent, { step: 10, unit: '$/ha a year' }, (v: any) => {
        m.rent = v;
        moneyChanged();
      }),
      ((): any => {
        const i: any = el('input', { type: 'checkbox', id: 'pr-wear' });
        i.checked = m.wear;
        i.addEventListener('change', () => {
          m.wear = i.checked;
          moneyChanged();
        });
        return el(
          'label',
          { class: 'toggle', for: 'pr-wear' },
          'Count wear, aging stock and replacements',
          i,
        );
      })(),
    ),
    el(
      'details',
      { id: 'price-list' },
      el('summary', { text: 'Full price list' }),
      el('p', {
        class: 'hint',
        text: 'Leave a box empty to let the price follow the feed bag. Prices marked “est.” are rough US figures that have not been checked.',
      }),
      ...PRICES.map(([cat, rows]) =>
        el(
          'div',
          { class: 'pr-cat' },
          el('h3', { text: cat }),
          ...rows
            .filter(r => r[0] !== 'feed')
            .map(([k, label, unit, , src]) => {
              const inp: any = el('input', {
                type: 'number',
                id: 'pr-' + k.replace('.', '-'),
                'data-k': k,
                min: 0,
                step: 0.01,
                value: m.over[k] != null ? String(m.over[k]) : '',
                inputmode: 'decimal',
              });
              inp.addEventListener('input', () => {
                const v: number = parseFloat(inp.value);
                if (inp.value === '' || !isFinite(v) || v < 0) delete m.over[k];
                else m.over[k] = v;
                moneyChanged();
              });
              const id: string = k.split('.')[1],
                name: string = id ? (PA[id] || GP[id] || {}).name || label : label;
              const url: string | undefined = (src.match(/https?:\S+/) || [])[0];
              return el(
                'label',
                { class: 'num', for: 'pr-' + k.replace('.', '-') },
                el(
                  'span',
                  {},
                  name,
                  ' ',
                  url
                    ? el('a', { href: url, target: '_blank', rel: 'noopener', text: 'source' })
                    : el('small', { text: 'est.' }),
                ),
                inp,
                el('small', { text: unit === '× list' ? unit : '$/' + unit }),
              );
            }),
        ),
      ),
    ),
    el('button', {
      class: 'btn small',
      type: 'button',
      id: 'price-reset',
      text: 'Reset all prices',
      onclick: (): void => {
        state.money = { ...MONEY_DEFAULTS, over: {} };
        renderPrices();
        moneyChanged();
      },
    }),
  );
  renderPriceHints();
}
