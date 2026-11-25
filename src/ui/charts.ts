import type { Ledger } from '../money/types';
import { ledger } from '../money/ledger';
import { AQ_A, AQ_P, GP, PA } from '../sim/lookup';
import { GRASS, pastureGrowth } from '../sim/pasture-rules';
import { clamp } from '../sim/util';
import { $, SERIES, css, el, fmt } from './dom';
import { book, colorFor, cur, isAq, isPa, state } from './state';

// charts
const tip: any = $('#tip');
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p: number = Math.pow(10, Math.floor(Math.log10(v)));
  const m: number = v / p;
  const n: number = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
  return n * p;
}
function lineChart(o: any): any {
  const W: number = 600,
    H: number = 220,
    ml: number = 38,
    mr: number = o.endLabels !== false && o.series.length <= 4 ? 70 : 14,
    mt: number = 10,
    mb: number = 26;
  const n: any = o.x.length;
  const ymax: any = o.yMax || niceMax(Math.max(1e-6, ...o.series.flatMap((s: any) => s.values)));
  const ymin: any = o.yMin || 0;
  const sx = (i: any): number => ml + (i / (n - 1)) * (W - ml - mr),
    sy = (v: any): number => mt + (1 - (clamp(v, ymin, ymax) - ymin) / (ymax - ymin)) * (H - mt - mb);
  const svg: SVGSVGElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', o.title);
  const S = (tag: string, a: any, txt?: any): SVGElement => {
    const e: SVGElement = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(a as Record<string, unknown>)) e.setAttribute(k, String(v));
    if (txt != null) e.textContent = txt;
    return e;
  };
  if (o.band) {
    svg.append(
      S('rect', {
        x: ml,
        y: sy(o.band[1]),
        width: W - ml - mr,
        height: Math.max(0, sy(o.band[0]) - sy(o.band[1])),
        fill: o.band[2],
        class: 'band',
      }),
    );
  }
  const ticks: number = 4;
  for (let i: number = 0; i <= ticks; i++) {
    const v: any = ymin + ((ymax - ymin) * i) / ticks;
    svg.append(
      S('line', { x1: ml, x2: W - mr, y1: sy(v), y2: sy(v), class: i === 0 ? 'axis' : 'gridline' }),
    );
    svg.append(
      S(
        'text',
        { x: ml - 6, y: sy(v) + 4, 'text-anchor': 'end' },
        o.yFmt ? o.yFmt(v) : fmt(v, ymax < 2 ? 2 : ymax < 20 ? 1 : 0),
      ),
    );
  }
  (o.refLines || []).forEach((r: any) => {
    svg.append(
      S('line', {
        x1: ml,
        x2: W - mr,
        y1: sy(r.y),
        y2: sy(r.y),
        stroke: 'var(--line-strong)',
        'stroke-dasharray': '3 3',
      }),
    );
    svg.append(S('text', { x: W - mr - 2, y: sy(r.y) - 3, 'text-anchor': 'end' }, r.label));
  });
  const xt: number = Math.min(8, n - 1);
  for (let i: number = 0; i <= xt; i++) {
    const idx: number = Math.round((i * (n - 1)) / xt);
    svg.append(
      S(
        'text',
        { x: sx(idx), y: H - 8, 'text-anchor': i === 0 ? 'start' : i === xt ? 'end' : 'middle' },
        o.xLabel(idx),
      ),
    );
  }
  o.series.forEach((s: any) => {
    const d: any = s.values.map((v: any, i: any) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`)
                           .join('');
    if (s.fill)
      svg.append(
        S('path', {
          d: d + `L${sx(n - 1).toFixed(1)} ${sy(ymin)}L${sx(0)} ${sy(ymin)}Z`,
          fill: s.color,
          opacity: 0.1,
        }),
      );
    svg.append(
      S('path', {
        d,
        fill: 'none',
        stroke: s.color,
        'stroke-width': 2,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
      }),
    );
    const last: any = s.values[n - 1];
    svg.append(
      S('circle', {
        cx: sx(n - 1),
        cy: sy(last),
        r: 4,
        fill: s.color,
        stroke: 'var(--surface)',
        'stroke-width': 2,
      }),
    );
  });
  if (o.endLabels !== false && o.series.length <= 4) {
    const placed: any[] = [];
    o.series
      .map((s: any) => ({ s, y: sy(s.values[n - 1]) }))
      .sort((a: any, b: any) => a.y - b.y)
      .forEach(({ s, y }: any) => {
        let yy: any = y;
        placed.forEach(p => {
          if (Math.abs(yy - p) < 11) yy = p + 11;
        });
        placed.push(yy);
        svg.append(S('text', { x: W - mr + 8, y: yy + 4, class: 'end-label' }, s.name));
        if (Math.abs(yy - y) > 2)
          svg.append(
            S('line', {
              x1: W - mr + 2,
              x2: W - mr + 7,
              y1: y,
              y2: yy + 1,
              stroke: 'var(--line-strong)',
            }),
          );
      });
  }
  const now: SVGElement = S('line', {
    x1: sx(0),
    x2: sx(0),
    y1: mt,
    y2: H - mb,
    stroke: 'var(--accent)',
    'stroke-width': 1.5,
    class: 'now',
  });
  svg.append(now);
  const xh: SVGElement = S('line', { x1: 0, x2: 0, y1: mt, y2: H - mb, class: 'xhair', style: 'display:none' });
  svg.append(xh);
  const wrap: any = el(
    'div',
    { class: 'chart' },
    el('h3', { text: o.title }),
    o.sub ? el('div', { class: 'sub', text: o.sub }) : null,
    svg,
  );
  if (o.series.length > 1) {
    const lg: any = el('div', { class: 'legend' });
    o.series.forEach((s: any) =>
      lg.append(el('span', {}, el('i', { style: `background:${s.color}` }), s.name)),
    );
    wrap.append(lg);
  }
  const toIdx = (ev: any): number => {
    const r: DOMRect = svg.getBoundingClientRect();
    const x: number = ((ev.clientX - r.left) / r.width) * W;
    return clamp(Math.round(((x - ml) / (W - ml - mr)) * (n - 1)), 0, n - 1);
  };
  svg.addEventListener('pointermove', ev => {
    const i: number = toIdx(ev);
    xh.setAttribute('x1', String(sx(i)));
    xh.setAttribute('x2', String(sx(i)));
    xh.style.display = '';
    tip.replaceChildren(
      el('div', { class: 't', text: o.xLabel(i, true) }),
      ...o.series.map((s: any) =>
        el(
          'div',
          { class: 'r' },
          el('span', {}, el('i', { class: 'k', style: `background:${s.color}` }), s.name),
          el('b', {
            text:
              (o.yFmt ? o.yFmt(s.values[i]) : fmt(s.values[i], ymax < 2 ? 3 : ymax < 20 ? 2 : 0)) +
              (o.unit ? ' ' + o.unit : ''),
          }),
        ),
      ),
    );
    tip.style.display = 'block';
    const tw: any = tip.offsetWidth;
    tip.style.left =
      (ev.pageX + 14 + tw > document.documentElement.clientWidth + window.scrollX
        ? ev.pageX - tw - 10
        : ev.pageX + 14) + 'px';
    tip.style.top = ev.pageY + 12 + 'px';
  });
  svg.addEventListener('pointerleave', () => {
    xh.style.display = 'none';
    tip.style.display = 'none';
  });
  wrap._now = (i: any): void => {
    now.setAttribute('x1', String(sx(i)));
    now.setAttribute('x2', String(sx(i)));
  };
  return wrap;
}
function barMeter(o: any): any {
  const wrap: any = el(
    'div',
    { class: 'chart' },
    el('h3', { text: o.title }),
    o.sub ? el('div', { class: 'sub', text: o.sub }) : null,
  );
  const max: number = Math.max(1e-6, ...o.rows.map((r: any) => r.max));
  o.rows.forEach((r: any) => {
    const row: any = el(
      'div',
      {
        style:
          'display:grid;grid-template-columns:110px 1fr 90px;gap:8px;align-items:center;font-size:12px;margin:4px 0',
      },
      el('span', {
        style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap',
        text: r.name,
      }),
      el(
        'div',
        {
          style:
            'position:relative;height:14px;background:var(--surface-2);border-radius:3px;overflow:hidden',
          title: `${r.name}: ${fmt(r.value, 1)} of ${fmt(r.max, 1)} ${o.unit}`,
        },
        el('i', {
          style: `position:absolute;left:0;top:0;bottom:0;width:${(r.max / max) * 100}%;background:var(--line)`,
        }),
        el('i', {
          style: `position:absolute;left:0;top:0;bottom:0;width:${(r.value / max) * 100}%;background:${r.color};border-radius:0 3px 3px 0`,
        }),
      ),
      el('span', {
        class: 'mono',
        style: 'text-align:right;color:var(--fg-2)',
        text: `${fmt(r.value, 1)} / ${fmt(r.max, 1)}`,
      }),
    );
    wrap.append(row);
  });
  wrap.append(
    el(
      'div',
      { class: 'legend' },
      el(
        'span',
        {},
        el('i', { class: 'rect', style: 'background:var(--line)' }),
        `potential ${o.unit}`,
      ),
      el('span', {}, el('i', { class: 'rect', style: 'background:var(--fg-2)' }), 'harvested'),
    ),
  );
  return wrap;
}
function growthCurveChart(res: any): any {
  const K: any = res.metrics.K0;
  const W: number = 600,
    H: number = 220,
    ml: number = 38,
    mr: number = 14,
    mt: number = 12,
    mb: number = 28;
  const S = (tag: string, a: any, txt?: any): SVGElement => {
    const e: SVGElement = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(a as Record<string, unknown>)) e.setAttribute(k, String(v));
    if (txt != null) e.textContent = txt;
    return e;
  };
  const svg: SVGSVGElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Grass growth rate against standing grass');
  const gmax: any = K;
  const rate = (g: any): number => pastureGrowth(g, K, 1);
  const rmax: number = niceMax(rate(K / 2));
  const sx = (g: any): number => ml + (g / gmax) * (W - ml - mr),
    sy = (r: any): number => mt + (1 - r / rmax) * (H - mt - mb);
  [
    [0, GRASS.p2, 'var(--serious)', 'Phase 1: slow recovery'],
    [GRASS.p2, GRASS.p3, 'var(--good)', 'Phase 2: fast leaf'],
    [GRASS.p3, gmax, 'var(--warn)', 'Phase 3: stemmy'],
  ].forEach(([a, b, c, l]) => {
    svg.append(
      S('rect', {
        x: sx(a),
        y: mt,
        width: sx(Math.min(b, gmax)) - sx(a),
        height: H - mt - mb,
        fill: c,
        class: 'band',
      }),
    );
    svg.append(S('text', { x: sx(a) + 4, y: mt + 12 }, l));
  });
  for (let i: number = 0; i <= 4; i++) {
    const r: number = (rmax * i) / 4;
    svg.append(
      S('line', { x1: ml, x2: W - mr, y1: sy(r), y2: sy(r), class: i === 0 ? 'axis' : 'gridline' }),
    );
    svg.append(S('text', { x: ml - 6, y: sy(r) + 4, 'text-anchor': 'end' }, fmt(r, 0)));
  }
  [0, 1000, 2000, 3000, 4000]
    .filter(v => v <= gmax)
    .forEach(v =>
      svg.append(S('text', { x: sx(v), y: H - 8, 'text-anchor': 'middle' }, fmt(v, 0) + ' kg/ha')),
    );
  let d: string = '';
  for (let g: number = 0; g <= gmax; g += gmax / 60)
    d += (d ? 'L' : 'M') + sx(g).toFixed(1) + ' ' + sy(rate(g)).toFixed(1);
  svg.append(S('path', { d, fill: 'none', stroke: 'var(--fg-2)', 'stroke-width': 2 }));
  const t: any = state.t;
  const arr: any = res.series.paddocks[t] || [];
  const occ: any = res.series.occupied[t];
  const dots: any[] = [];
  arr.forEach((g: number, i: number) => {
    const c: string = css(SERIES[i % 8]);
    const dot: SVGElement = S('circle', {
      cx: sx(Math.min(g, gmax)),
      cy: sy(rate(Math.min(g, gmax))),
      r: i === occ ? 6 : 4,
      fill: c,
      stroke: 'var(--surface)',
      'stroke-width': 2,
    });
    svg.append(dot);
    dots.push(dot);
    if (i === occ)
      svg.append(
        S(
          'text',
          { x: sx(Math.min(g, gmax)) + 8, y: sy(rate(Math.min(g, gmax))) - 6, class: 'end-label' },
          'grazing now',
        ),
      );
  });
  const wrap: any = el(
    'div',
    { class: 'chart' },
    el('h3', { text: 'The grass S-curve' }),
    el('div', {
      class: 'sub',
      text: 'daily growth (kg DM/ha/day at full growing conditions) against standing grass measured to ground level · dots are your paddocks today',
    }),
    svg,
    el(
      'div',
      { class: 'legend' },
      el('span', {}, el('i', { class: 'rect', style: 'background:var(--serious)' }), 'recovering'),
      el('span', {}, el('i', { class: 'rect', style: 'background:var(--good)' }), 'fast growth'),
      el('span', {}, el('i', { class: 'rect', style: 'background:var(--warn)' }), 'over-mature'),
    ),
  );
  wrap._now = (i: any): void => {
    const a: any = res.series.paddocks[i] || [];
    const o: any = res.series.occupied[i];
    dots.forEach((dot, k) => {
      const g: number = Math.min(a[k] || 0, gmax);
      dot.setAttribute('cx', sx(g));
      dot.setAttribute('cy', sy(rate(g)));
      dot.setAttribute('r', k === o ? 6 : 4);
    });
    const lab: Element | null = svg.querySelector('.end-label');
    if (lab) {
      const g: number = Math.min(a[o] || 0, gmax);
      lab.setAttribute('x', String(sx(g) + 8));
      lab.setAttribute('y', String(sy(rate(g)) - 6));
    }
  };
  return wrap;
}
let chartEls: any[] = [];
export function renderCharts(): void {
  const res: any = state.result,
    box: any = $('#charts');
  box.replaceChildren();
  chartEls = [];
  if (!res) return;
  const S: any = res.series;
  const ids: any = (state.order as any)[state.mode].slice(0, 8);
  if (isAq()) {
    const x: any = S.day;
    const xl = (i: any, long: any): string =>
      long ? `Week ${Math.floor(x[i] / 7) + 1}, day ${x[i]}` : `wk ${Math.floor(x[i] / 7) + 1}`;
    chartEls.push(
      lineChart({
        title: 'Ammonia and nitrite',
        sub: 'mg/L · shaded band is the danger zone',
        x,
        xLabel: xl,
        unit: 'mg/L',
        band: [0.5, 99, 'var(--critical)'],
        yMax: Math.max(1, niceMax(Math.max(...S.nh3, ...S.no2))),
        series: [
          { name: 'Ammonia', values: S.nh3, color: css('--s2') },
          { name: 'Nitrite', values: S.no2, color: css('--s7') },
        ],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Nitrate',
        sub: 'mg/L · plants and water changes pull it down',
        x,
        xLabel: xl,
        unit: 'mg/L',
        yMax: Math.max(50, niceMax(Math.max(...S.no3))),
        refLines: [{ y: 40, label: '40: act' }],
        series: [{ name: 'Nitrate', values: S.no3, color: css('--s1'), fill: true }],
      }),
    );
    const pops: any = ids.filter((id: any) => S.pop[id])
                         .map((id: any) => ({
                           name: AQ_A[id].name,
                           values: S.pop[id],
                           color: css(SERIES[(state.order as any)[state.mode].indexOf(id)]),
                         }));
    if (pops.length)
      chartEls.push(
        lineChart({
          title: 'Animals alive',
          sub: 'count per species',
          x,
          xLabel: xl,
          yFmt: (v: any): string => fmt(v, 0),
          series: pops,
        }),
      );
    const hs: any = ids.filter((id: any) => S.health[id])
                       .map((id: any) => ({
                         name: AQ_A[id].name,
                         values: S.health[id].map((v: any) => v * 100),
                         color: css(SERIES[(state.order as any)[state.mode].indexOf(id)]),
                       }));
    if (hs.length)
      chartEls.push(
        lineChart({
          title: 'Condition',
          sub: '% · below 45 fish start dying',
          x,
          xLabel: xl,
          yMax: 100,
          unit: '%',
          yFmt: (v: any): string => fmt(v, 0),
          refLines: [{ y: 45, label: '45' }],
          series: hs,
        }),
      );
    chartEls.push(
      lineChart({
        title: 'Algae, oxygen and disease',
        sub: 'algae and disease indexes, oxygen saturation, all 0–100',
        x,
        xLabel: xl,
        yMax: 110,
        yFmt: (v: any): string => fmt(v, 0),
        series: [
          { name: 'Algae', values: S.algae, color: css('--s6'), fill: true },
          { name: 'Oxygen %', values: S.o2, color: css('--s1') },
          { name: 'Disease', values: S.disease, color: css('--s8') },
          ...(Math.max(...S.ich) > 0.5 ? [{ name: 'Ich', values: S.ich, color: css('--s4') }] : []),
        ],
      }),
    );
    if (Math.max(...S.temp) - Math.min(...S.temp) > 0.5)
      chartEls.push(
        lineChart({
          title: 'Water temperature',
          sub: '°C · the heater holds it until the power or the weather says otherwise',
          x,
          xLabel: xl,
          unit: '°C',
          yFmt: (v: any): string => fmt(v, 0),
          series: [{ name: 'Water', values: S.temp, color: css('--s2') }],
        }),
      );
    chartEls.push(
      lineChart({
        title: 'pH',
        sub: 'drifts down as nitrification uses up the KH buffer',
        x,
        xLabel: xl,
        yMin: 4.5,
        yMax: 9,
        yFmt: (v: any): string => fmt(v, 1),
        refLines: [{ y: 6.2, label: 'bacteria stall' }],
        series: [{ name: 'pH', values: S.ph, color: css('--s3') }],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Carbonate hardness (KH)',
        sub: '°dKH · the buffer that holds pH; water changes top it up',
        x,
        xLabel: xl,
        unit: '°dKH',
        yMax: Math.max(6, niceMax(Math.max(...S.kh))),
        yFmt: (v: any): string => fmt(v, 0),
        refLines: [{ y: 2, label: '2: crash risk' }],
        series: [{ name: 'KH', values: S.kh, color: css('--s5'), fill: true }],
      }),
    );
    const pb: any = ids.filter((id: any) => S.plantB[id])
                       .map((id: any) => ({
                         name: AQ_P[id].name,
                         values: S.plantB[id].map((v: any) => v * 100),
                         color: css(SERIES[(state.order as any)[state.mode].indexOf(id)]),
                       }));
    if (pb.length)
      chartEls.push(
        lineChart({
          title: 'Plant growth',
          sub: '% of a mature stand',
          x,
          xLabel: xl,
          yMax: 100,
          unit: '%',
          yFmt: (v: any): string => fmt(v, 0),
          series: pb,
        }),
      );
  } else if (isPa()) {
    const x: any = S.week;
    const xl = (i: any, long: any): string => (long ? `Week ${x[i] + 1}` : `wk ${x[i] + 1}`);
    chartEls.push(
      lineChart({
        title: 'Grass on the pasture',
        sub: 'kg dry matter per hectare · band is comfortable grazing',
        x,
        xLabel: xl,
        unit: 'kg/ha',
        yMax: 5000,
        yFmt: (v: any): string => fmt(v, 0),
        band: [GRASS.p2, GRASS.p3, 'var(--good)'],
        series: [{ name: 'Grass', values: S.grass, color: css('--s3'), fill: true }],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Air temperature',
        sub: '°C · weekly mean and night low',
        x,
        xLabel: xl,
        unit: '°C',
        yMin: -15,
        yMax: 45,
        yFmt: (v: any): string => fmt(v, 0),
        refLines: [
          { y: 5, label: 'grass stops' },
          { y: 0, label: 'frost' },
        ],
        series: [
          { name: 'Mean', values: S.temp, color: css('--s2') },
          { name: 'Night low', values: S.tmin, color: css('--s7') },
        ],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Rain',
        sub: 'mm per week',
        x,
        xLabel: xl,
        unit: 'mm',
        yFmt: (v: any): string => fmt(v, 0),
        series: [{ name: 'Rain', values: S.rain, color: css('--s1'), fill: true }],
      }),
    );
    const NP: any = res.metrics.paddocks;
    if (NP > 1) {
      const show: number = Math.min(NP, 8);
      const ps: any[] = [];
      for (let i: number = 0; i < show; i++)
        ps.push({
          name: 'Paddock ' + (i + 1),
          values: S.paddocks.map((a: any) => a[i]),
          color: css(SERIES[i]),
        });
      chartEls.push(
        lineChart({
          title: 'Grass by paddock',
          sub:
            (NP > 8 ? `first 8 of ${NP} paddocks · ` : '') +
            'kg DM/ha · each rests while the others are grazed',
          x,
          xLabel: xl,
          unit: 'kg/ha',
          yMax: 4000,
          yFmt: (v: any): string => fmt(v, 0),
          endLabels: false,
          band: [800, 2600, 'var(--good)'],
          series: ps,
        }),
      );
    }
    chartEls.push(growthCurveChart(res));
    chartEls.push(
      lineChart({
        title: 'Worm larvae on the ground',
        sub: 'index 0–100 · where the animals are standing, and the farm average',
        x,
        xLabel: xl,
        yMax: 100,
        yFmt: (v: any): string => fmt(v, 0),
        series: [
          { name: 'Grazed paddock', values: S.larvae, color: css('--s8'), fill: true },
          { name: 'Farm average', values: S.larvaeFarm, color: css('--s4') },
        ],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Worm burden, disease and dewormer',
        sub: 'burden and disease 0–100 · dewormer effectiveness in %',
        x,
        xLabel: xl,
        yMax: 100,
        yFmt: (v: any): string => fmt(v, 0),
        series: [
          { name: 'Worm burden', values: S.parasites, color: css('--s8') },
          { name: 'Disease', values: S.disease, color: css('--s7') },
          { name: 'Dewormer works %', values: S.efficacy, color: css('--s3') },
        ],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Rats and mice',
        sub: 'index 0–100 · above 40 they take eggs, kill chicks and show up in daylight',
        x,
        xLabel: xl,
        yMax: 100,
        yFmt: (v: any): string => fmt(v, 0),
        refLines: [{ y: 40, label: '40' }],
        series: [{ name: 'Rodents', values: S.rodents, color: css('--s2'), fill: true }],
      }),
    );
    const al: any = ids.filter((id: any) => S.alive[id])
                       .map((id: any) => ({
                         name: PA[id].name,
                         values: S.alive[id],
                         color: css(SERIES[(state.order as any)[state.mode].indexOf(id)]),
                       }));
    if (al.length)
      chartEls.push(
        lineChart({
          title: 'Animals alive',
          sub: 'count per species',
          x,
          xLabel: xl,
          yFmt: (v: any): string => fmt(v, 0),
          series: al,
        }),
      );
    const hs: any = ids.filter((id: any) => S.health[id])
                       .map((id: any) => ({
                         name: PA[id].name,
                         values: S.health[id].map((v: any) => v * 100),
                         color: css(SERIES[(state.order as any)[state.mode].indexOf(id)]),
                       }));
    if (hs.length)
      chartEls.push(
        lineChart({
          title: 'Condition',
          sub: '% · below 35 animals start dying',
          x,
          xLabel: xl,
          yMax: 100,
          unit: '%',
          yFmt: (v: any): string => fmt(v, 0),
          refLines: [{ y: 35, label: '35' }],
          series: hs,
        }),
      );
    const m: any = res.metrics;
    const rows: any = [
      ['eggs', 'Eggs (dozen)', 1 / 12],
      ['milk', 'Milk (L)', 1],
      ['wool', 'Wool & fibre (kg)', 1],
      ['honey', 'Honey (kg)', 1],
      ['meat', 'Meat (kg)', 1],
    ]
      .filter(([k]: any[]) => m.potential[k] > 0)
      .map(([k, name, f]: any[], i: number) => ({
        name,
        value: m.totals[k] * f,
        max: m.potential[k] * f,
        color: css(SERIES[i]),
      }));
    {
      const bc: any = ids.filter((id: any) => S.bcs && S.bcs[id] && PA[id].dm > 0 && !PA[id].tags.includes('poultry'))
                         .map((id: any) => ({
                           name: PA[id].name,
                           values: S.bcs[id],
                           color: css(SERIES[(state.order as any)[state.mode].indexOf(id)]),
                         }));
      if (bc.length)
        chartEls.push(
          lineChart({
            title: 'Body condition score',
            sub: '1 is emaciated, 5 is obese · band is the 2.5–3.5 farmers aim for',
            x,
            xLabel: xl,
            yMin: 1,
            yMax: 5,
            yFmt: (v: any): string => fmt(v, 1),
            band: [2.5, 3.5, 'var(--good)'],
            series: bc,
          }),
        );
    }
    chartEls.push(
      lineChart({
        title: 'Feed bought',
        sub: 'tonnes so far · hay for the grazers, grain and pellets for poultry, pigs and dogs',
        x,
        xLabel: xl,
        unit: 't',
        yFmt: (v: any): string => fmt(v, 1),
        series: [
          { name: 'Hay', values: S.hay.map((v: any) => v / 1000), color: css('--s6') },
          { name: 'Grain', values: S.grain.map((v: any) => v / 1000), color: css('--s2') },
        ],
      }),
    );
    if (rows.length)
      chartEls.push(
        barMeter({
          title: 'Products',
          sub: 'what the stock gave against what it could',
          unit: '',
          rows,
        }),
      );
  } else {
    const x: any = S.week;
    const xl = (i: any, long: any): string => (long ? `Week ${x[i] + 1}` : `wk ${x[i] + 1}`);
    chartEls.push(
      lineChart({
        title: 'Soil moisture',
        sub: '% of field capacity · band is comfortable for most crops',
        x,
        xLabel: xl,
        yMax: 140,
        unit: '%',
        yFmt: (v: any): string => fmt(v, 0),
        band: [35, 100, 'var(--good)'],
        series: [
          {
            name: 'Moisture',
            values: S.moisture.map((v: any) => v * 100),
            color: css('--s1'),
            fill: true,
          },
        ],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Air temperature',
        sub: '°C · weekly mean and night low',
        x,
        xLabel: xl,
        unit: '°C',
        yMin: -10,
        yMax: 45,
        yFmt: (v: any): string => fmt(v, 0),
        refLines: [{ y: 0, label: 'frost' }],
        series: [
          { name: 'Mean', values: S.temp, color: css('--s2') },
          { name: 'Night low', values: S.tmin, color: css('--s7') },
        ],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Rain and irrigation',
        sub: 'mm per week',
        x,
        xLabel: xl,
        unit: 'mm',
        yFmt: (v: any): string => fmt(v, 0),
        series: [{ name: 'Water in', values: S.rain, color: css('--s1'), fill: true }],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Soil nitrogen',
        sub: 'index · below 15 plants go hungry',
        x,
        xLabel: xl,
        yMax: 120,
        yFmt: (v: any): string => fmt(v, 0),
        refLines: [{ y: 15, label: '15' }],
        series: [{ name: 'Nitrogen', values: S.nitrogen, color: css('--s3'), fill: true }],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Pests and helpers',
        sub: 'population indexes, 0–100',
        x,
        xLabel: xl,
        yMax: 100,
        yFmt: (v: any): string => fmt(v, 0),
        endLabels: false,
        series: [
          { name: 'Aphids', values: S.aphids, color: css('--s8') },
          { name: 'Slugs', values: S.slugs, color: css('--s2') },
          { name: 'Disease', values: S.fungal, color: css('--s7') },
          { name: 'Weeds', values: S.weeds, color: css('--s6') },
          { name: 'Pollinators', values: S.pollinators, color: css('--s4') },
          { name: 'Predators', values: S.beneficials, color: css('--s3') },
        ],
      }),
    );
    chartEls.push(
      lineChart({
        title: 'Caterpillars and flea beetles',
        sub: 'population indexes, 0–100 · insect mesh keeps both off',
        x,
        xLabel: xl,
        yMax: 100,
        yFmt: (v: any): string => fmt(v, 0),
        series: [
          { name: 'Caterpillars', values: S.caterpillars, color: css('--s5') },
          { name: 'Flea beetles', values: S.fleabeetles, color: css('--s1') },
        ],
      }),
    );
    {
      const ids: string[] = Object.keys(S.harvest)
                                  .filter(id => S.harvest[id].some((v: any) => v > 0.01))
                                  .sort(
                                    (a, b) =>
                                      S.harvest[b].reduce((x: any, y: any) => x + y, 0) - S.harvest[a].reduce((x: any, y: any) => x + y, 0),
                                  )
                                  .slice(0, 8);
      if (ids.length)
        chartEls.push(
          lineChart({
            title: 'Harvest calendar',
            sub: 'kg picked each week, by crop · gluts and gaps show up here',
            x,
            xLabel: xl,
            unit: 'kg',
            yFmt: (v: any): string => fmt(v, 1),
            series: ids.map(id => ({
              name: GP[id].name,
              values: S.harvest[id],
              color: colorFor(id),
            })),
          }),
        );
    }
    chartEls.push(
      lineChart({
        title: 'Soil temperature',
        sub: '°C · seeds of each crop wait for their germination temperature',
        x,
        xLabel: xl,
        unit: '°C',
        yFmt: (v: any): string => fmt(v, 0),
        refLines: [
          { y: 6, label: 'peas, lettuce' },
          { y: 16, label: 'beans, squash' },
        ],
        series: [{ name: 'Soil', values: S.soilT, color: css('--s2'), fill: true }],
      }),
    );
    const hs: any = ids.filter((id: any) => S.health[id])
                       .map((id: any) => ({
                         name: GP[id].name,
                         values: S.health[id].map((v: any) => v * 100),
                         color: css(SERIES[(state.order as any)[state.mode].indexOf(id)]),
                       }));
    if (hs.length)
      chartEls.push(
        lineChart({
          title: 'Plant condition',
          sub: '% · zero once a species is gone',
          x,
          xLabel: xl,
          yMax: 100,
          unit: '%',
          yFmt: (v: any): string => fmt(v, 0),
          series: hs,
        }),
      );
    const rows: any = res.plants.filter((p: any) => p.sp.yieldKg > 0)
                                .map((p: any) => ({
                                  name: p.sp.name,
                                  value: p.Y,
                                  max: p.sp.yieldKg * p.n0,
                                  color: colorFor(p.sp.id),
                                }));
    if (rows.length)
      chartEls.push(
        barMeter({
          title: 'Harvest',
          sub: 'kg harvested against what the planting could give',
          unit: 'kg',
          rows,
        }),
      );
  }
  {
    const LG: Ledger = (state.ledger = ledger(res, cur(), book()));
    const x: any = isAq() ? S.day : S.week;
    const xl: any = isAq()
                   ? (i: any, long: any): string =>
                       long ? `Week ${Math.floor(x[i] / 7) + 1}, day ${x[i]}` : `wk ${Math.floor(x[i] / 7) + 1}`
                   : (i: any, long: any): string => (long ? `Week ${x[i] + 1}` : `wk ${x[i] + 1}`);
    const ser: any = [{ name: 'Running costs', values: LG.spent, color: css('--s2') }];
    if (LG.earned.some((v: any) => v > 0))
      ser.push({
        name: isAq() ? 'Given back' : 'Produce worth',
        values: LG.earned,
        color: css('--s3'),
      });
    chartEls.unshift(
      lineChart({
        title: 'Money over time',
        sub: '$ so far · running costs against the shop value of what comes out (setup not included)',
        x,
        xLabel: xl,
        unit: '$',
        yFmt: (v: any): string => '$' + fmt(v, 0),
        series: ser,
      }),
    );
  }
  chartEls.forEach(c => box.append(c));
  renderTable();
}
export function moveNow(): void {
  chartEls.forEach(c => c._now && c._now(state.t));
}
function renderTable(): void {
  const res: any = state.result,
    box: any = $('#table-view');
  box.replaceChildren();
  if (!res) return;
  const S: any = res.series;
  let cols: any, rows: any;
  if (isAq()) {
    cols = [
      ['Week', (i: any): number => Math.floor(S.day[i] / 7) + 1],
      ['NH₃ total', (i: any): string => fmt(S.nh3[i], 2)],
      ['NH₃ free µg/L', (i: any): string => fmt(S.fnh3[i] * 1000, 0)],
      ['NO₂', (i: any): string => fmt(S.no2[i], 2)],
      ['NO₃', (i: any): string => fmt(S.no3[i], 0)],
      ['O₂ %', (i: any): string => fmt(S.o2[i], 0)],
      ['Algae', (i: any): string => fmt(S.algae[i], 0)],
      ['Disease', (i: any): string => fmt(S.disease[i], 0)],
      ['Ich', (i: any): string => fmt(S.ich[i], 0)],
      ['pH', (i: any): string => fmt(S.ph[i], 2)],
      ['KH', (i: any): string => fmt(S.kh[i], 1)],
      ...Object.keys(S.pop).map(id => [AQ_A[id].name, (i: any): string => fmt(S.pop[id][i], 0)]),
    ];
    rows = S.day.map((_: any, i: any) => i).filter((i: any) => i % 7 === 0);
  } else if (isPa()) {
    cols = [
      ['Week', (i: any): any => S.week[i] + 1],
      ['Temp °C', (i: any): string => fmt(S.temp[i], 0)],
      ['Low °C', (i: any): string => fmt(S.tmin[i], 0)],
      ['Rain mm', (i: any): string => fmt(S.rain[i], 0)],
      ['Grass kg/ha', (i: any): string => fmt(S.grass[i], 0)],
      ['Paddock', (i: any): any => S.occupied[i] + 1],
      ['Larvae', (i: any): string => fmt(S.larvae[i], 0)],
      ['Worms', (i: any): string => fmt(S.parasites[i], 0)],
      ['Dewormer %', (i: any): string => fmt(S.efficacy[i], 0)],
      ['Disease', (i: any): string => fmt(S.disease[i], 0)],
      ['Rats', (i: any): string => fmt(S.rodents[i], 0)],
      ['Eggs', (i: any): string => fmt(S.eggs[i], 0)],
      ['Milk L', (i: any): string => fmt(S.milk[i], 0)],
      ['Lost', (i: any): string => fmt(S.losses[i], 0)],
      ...Object.keys(S.alive).map(id => [PA[id].name, (i: any): string => fmt(S.alive[id][i], 0)]),
    ];
    rows = S.week.map((_: any, i: any) => i);
  } else {
    cols = [
      ['Week', (i: any): any => S.week[i] + 1],
      ['Temp °C', (i: any): string => fmt(S.temp[i], 0)],
      ['Low °C', (i: any): string => fmt(S.tmin[i], 0)],
      ['Water mm', (i: any): string => fmt(S.rain[i], 0)],
      ['Moisture %', (i: any): string => fmt(S.moisture[i] * 100, 0)],
      ['N', (i: any): string => fmt(S.nitrogen[i], 0)],
      ['Aphids', (i: any): string => fmt(S.aphids[i], 0)],
      ['Slugs', (i: any): string => fmt(S.slugs[i], 0)],
      ['Disease', (i: any): string => fmt(S.fungal[i], 0)],
      ['Weeds', (i: any): string => fmt(S.weeds[i], 0)],
      ['Bees', (i: any): string => fmt(S.pollinators[i], 0)],
      ['Predators', (i: any): string => fmt(S.beneficials[i], 0)],
      ['Harvest kg', (i: any): string => fmt(S.yield[i], 1)],
      ...Object.keys(S.alive).map(id => [GP[id].name, (i: any): string => fmt(S.alive[id][i], 0)]),
    ];
    rows = S.week.map((_: any, i: any) => i);
  }
  const table: any = el(
    'table',
    {},
    el('thead', {}, el('tr', {}, ...cols.map((c: any) => el('th', { text: c[0] })))),
    el(
      'tbody',
      {},
      ...rows.map((i: any) => el('tr', {}, ...cols.map((c: any) => el('td', { text: String(c[1](i)) })))),
    ),
  );
  box.append(table);
}
