import type { Ledger } from '../money/types';
import { ledger } from '../money/ledger';
import { usd } from '../money/prices';
import { $, el, fmt } from './dom';
import { book, cur, state } from './state';

// verdict
// money: setup, running costs and the value of what comes out, at rough 2026 US prices
export const money: any = usd;
export function renderMoney(): void {
  const box: any = $('#money');
  const res: any = state.result;
  if (!res) {
    $('#money-strip').hidden = true;
    box.replaceChildren(el('div', { class: 'empty', text: 'Run the simulation to see the bill.' }));
    return;
  }
  const L: Ledger = (state.ledger = ledger(res, cur(), book()));
  const span: string =
    res.mode === 'aquarium' ? `${fmt(L.months, 0)} months` : `${res.series.week.length} weeks`;
  const head: any = el(
    'div',
    { class: 'money-head' },
    el(
      'div',
      { class: 'mh' },
      el('div', { class: 'l', text: 'Running costs' }),
      el('div', { class: 'v', text: money(L.runTotal) }),
      el('div', {
        class: 's',
        text: `${money(L.runTotal / Math.max(L.months, 0.25))} a month · ${span}`,
      }),
    ),
    el(
      'div',
      { class: 'mh' },
      el('div', { class: 'l', text: res.mode === 'aquarium' ? 'Given back' : 'Produce worth' }),
      el('div', { class: 'v', text: money(L.incomeTotal) }),
      el('div', {
        class: 's',
        text:
          res.mode === 'aquarium'
            ? 'young traded in'
            : ({
              home: 'used at home, rest sold',
              shop: 'at shop prices',
              sell: 'if you sold it all',
            } as Record<string, string>)[state.money.value],
      }),
    ),
    el(
      'div',
      { class: 'mh' },
      el('div', { class: 'l', text: 'Net' }),
      el('div', {
        class: 'v ' + (L.net >= 0 ? 'st-good' : 'st-serious'),
        text: (L.net >= 0 ? '+' : '') + money(L.net),
      }),
      el('div', {
        class: 's',
        text:
          (L.net >= 0 ? 'ahead' : 'behind') + (L.lost > 0 ? ', after losses' : ' on running costs'),
      }),
    ),
    el(
      'div',
      { class: 'mh' },
      el('div', { class: 'l', text: 'Setup' }),
      el('div', { class: 'v', text: money(L.setupTotal) }),
      el('div', {
        class: 's',
        text:
          res.mode === 'aquarium'
            ? 'once'
            : L.payback == null
              ? 'never pays back'
              : L.payback > 200
                ? 'over 200 years to pay back'
                : `pays back in ${L.payback < 1.5 ? 'about a year' : fmt(L.payback, 0) + ' years'}`,
      }),
    ),
  );
  const bars = (rows: any, colorVar: string): any => {
    const max: number = Math.max(1e-6, ...rows.map((r: any) => r[1]));
    return el(
      'div',
      { class: 'money-rows' },
      ...rows
        .sort((a: any, b: any) => b[1] - a[1])
        .map(([l, v]: any) =>
          el(
            'div',
            { class: 'mr' },
            el('span', { class: 'ml', text: l }),
            el(
              'span',
              { class: 'mb' },
              el('i', {
                style: `width:${Math.max(2, (v / max) * 100)}%;background:var(${colorVar})`,
              }),
            ),
            el('span', { class: 'mv mono', text: money(v) }),
          ),
        ),
    );
  };
  const strip: any = $('#money-strip');
  strip.hidden = false;
  $('#money-strip-head').replaceChildren(...[...head.children].map(n => n.cloneNode(true)));
  box.replaceChildren(
    head,
    ...(L.unit.length
      ? [el('div', { class: 'money-unit' }, ...L.unit.map((u: any) => el('p', { text: u })))]
      : []),
    el('h3', { text: 'Where the money goes' }),
    bars(L.run, '--s2'),
    ...(L.lost > 0
      ? [
        el(
          'div',
          { class: 'money-rows' },
          el(
            'div',
            { class: 'mr' },
            el('span', { class: 'ml', text: 'Animals lost (replacement value)' }),
            el(
              'span',
              { class: 'mb' },
              el('i', {
                // eslint-disable-next-line hard/max-len, @stylistic/max-len -- one whole message
                style: `width:${Math.max(2, Math.min(100, (L.lost / Math.max(1e-6, ...L.run.map((r: any) => r[1]))) * 100))}%;background:var(--critical)`,
              }),
            ),
            el('span', { class: 'mv mono', text: money(L.lost) }),
          ),
        ),
      ]
      : []),
    ...(L.income.length
      ? [
        el('h3', { text: res.mode === 'aquarium' ? 'What comes back' : 'What it produces' }),
        bars(L.income, '--s3'),
      ]
      : []),
    el(
      'details',
      {},
      el('summary', { text: `Setup, once: ${money(L.setupTotal)}` }),
      bars(L.setup, '--s1'),
      null,
    ),
    el('p', {
      class: 'hint',
      // eslint-disable-next-line hard/max-len, @stylistic/max-len -- one whole message
      text: `${L.note ? L.note + ' ' : ''}About ${fmt(L.hours, 1)} hours of work a week${state.money.wage ? '' : ', not charged'}. Wear and aging stock come to about ${money(L.wearYear)} a year${state.money.wear ? ', counted above' : ', not counted'}.`,
    }),
  );
}
