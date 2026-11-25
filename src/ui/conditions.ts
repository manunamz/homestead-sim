import { CLIMATES } from '../data/garden';
import { $, defaults, el } from './dom';
import { renderRoster } from './roster';
import { afterChange } from './run';
import { SIMPLE, setSimple } from './simple';
import { MD, cur, isAq, state } from './state';

// presets
export function renderPresets(): void {
  const sel: any = $('#preset');
  sel.replaceChildren(
    el('option', { value: '', text: 'Choose a preset…' }),
    ...MD().presets.map((p: any, i: any) => el('option', { value: String(i), text: p.name })),
  );
  const same = (a: any, b: any): boolean => {
      const k: string[] = Object.keys(a);
      return k.length === Object.keys(b || {}).length && k.every(x => a[x] === b[x]);
    },
    pi: any = MD().presets.findIndex(
      (p: any) =>
        same(p.stock, state.stock[state.mode]) &&
        Object.entries(p.cond).every(([k, v]) => cur()[k] === v),
    );
  sel.value = pi >= 0 ? String(pi) : '';
  $('#preset-blurb').textContent = pi >= 0 ? MD().presets[pi].blurb : '';
}
export function loadPreset(p: any): void {
  state.cond[state.mode] = { ...defaults(MD().conditions), ...p.cond };
  state.stock[state.mode] = { ...p.stock };
  if (isAq()) state.plants.aquarium = { ...(p.plants || {}) };
  state.order[state.mode] = [
    ...Object.keys(p.stock),
    ...(isAq() ? Object.keys(p.plants || {}) : []),
  ];
  $('#preset-blurb').textContent = p.blurb;
  renderConditions();
  renderRoster();
  afterChange(true);
}

// conditions
export function renderConditions(): void {
  const box: any = $('#conditions');
  box.replaceChildren();
  const defs: any = MD().conditions;
  const c: any = cur();
  $('#cond-title').textContent = MD().condTitle;
  defs
    .filter((d: any) => !state.simple || SIMPLE[state.mode].includes(d.id))
    .forEach((d: any) => {
      const f: any = el('div', { class: 'field' });
      const id: string = 'c-' + d.id;
      if (d.type === 'seg') {
        f.append(el('label', { text: d.label, for: id }), el('span', { class: 'val' }));
        const seg: any = el('div', { class: 'seg', role: 'group', 'aria-label': d.label, id });
        d.opts.forEach(([v, l]: any) =>
          seg.append(
            el('button', {
              type: 'button',
              text: l,
              'aria-pressed': String(c[d.id] === v),
              onclick: (): void => {
                c[d.id] = v;
                [...seg.children].forEach(b =>
                  b.setAttribute('aria-pressed', String(b.textContent === l)),
                );
                afterChange();
              },
            }),
          ),
        );
        f.append(seg);
      } else if (d.type === 'toggle') {
        const lab: any = el('label', { class: 'toggle', for: id }, d.label);
        const inp: any = el('input', { type: 'checkbox', id });
        inp.checked = !!c[d.id];
        inp.addEventListener('change', () => {
          c[d.id] = inp.checked;
          afterChange();
        });
        lab.append(inp);
        lab.style.gridColumn = '1/-1';
        f.append(lab);
      } else if (d.type === 'select') {
        f.append(el('label', { text: d.label, for: id }), el('span', { class: 'val' }));
        const sel: any = el('select', { id });
        d.opts.forEach(([v, l]: any) => sel.append(el('option', { value: v, text: l })));
        sel.value = c[d.id];
        sel.addEventListener('change', () => {
          c[d.id] = sel.value;
          if (d.id === 'climate') {
            c.rain = CLIMATES[c.climate].rain;
            renderConditions();
            $('#c-climate').focus();
          }
          afterChange();
        });
        f.append(sel);
      } else {
        const val: any = el('span', { class: 'val', text: fmtCond(d, c[d.id]) });
        const inp: any = el('input', {
          type: 'range',
          id,
          min: d.min,
          max: d.max,
          step: d.step,
          value: c[d.id],
        });
        inp.addEventListener('input', () => {
          c[d.id] = Number(inp.value);
          val.textContent = fmtCond(d, c[d.id]);
          afterChange();
        });
        f.append(el('label', { text: d.label, for: id }), val, inp);
      }
      if (d.hint) f.append(el('div', { class: 'hint', text: d.hint }));
      box.append(f);
    });
  if (state.simple)
    box.append(
      el('button', {
        class: 'btn small',
        type: 'button',
        text: `Show all ${defs.length} settings`,
        onclick: (): void => setSimple(false),
      }),
    );
}
export const fmtCond = (d: any, v: any): string => `${v}${d.unit ? ' ' + d.unit : ''}`;
