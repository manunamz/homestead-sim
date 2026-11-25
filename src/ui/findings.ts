import { GRASS, PRED_NAMES } from '../sim/pasture-rules';
import { has, plural } from '../sim/util';
import { $, el, fmt } from './dom';
import { MD, cur, isAq, isPa, state } from './state';

const ICON: Record<string, any> = {
  good: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l3 3 7-7"/></svg>',
  warn: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2l6 11H2z"/><path d="M8 7v3"/></svg>',
  serious:
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M8 5v4M8 11v.5"/></svg>',
  critical:
    // eslint-disable-next-line hard/max-len -- one whole message
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5"/></svg>',
  info: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M8 7v4M8 5v.5"/></svg>',
};
const ORDER: Record<string, any> = { critical: 0, serious: 1, warn: 2, info: 3, good: 4 };
export function renderFindings(dyn: any): void {
  const c: any = cur();
  const stat: any = MD().findings(c);
  const all: any[] = [...dyn.map((f: any) => ({ ...f, dyn: true })), ...stat].sort(
    (a, b) => ORDER[a.sev] - ORDER[b.sev],
  );
  const box: any = $('#findings');
  box.replaceChildren();
  $('#findings-count').textContent =
    `${all.filter(f => f.sev === 'critical' || f.sev === 'serious').length} serious · ${all.filter(f => f.sev === 'good').length} good`;
  all.forEach(f => {
    const d: any = el('div', { class: 'finding ' + f.sev });
    const h: any = el('div', { class: 'h' });
    const ic: any = el('span', { class: 'st-' + f.sev, html: ICON[f.sev] });
    ic.style.display = 'contents';
    h.append(ic, el('span', { text: (f.dyn ? 'Observed: ' : '') + f.text }));
    d.append(h);
    if (f.lesson) {
      const det: any = el(
        'details',
        {},
        el('summary', { text: 'Why it matters' }),
        el('div', { class: 'lesson', text: f.lesson }),
      );
      d.append(det);
    }
    box.append(d);
  });
}
export function dynamicFindings(res: any): any[] {
  const F: any[] = [];
  const add = (sev: string, text: string, lesson: string): number => F.push({ sev, text, lesson });
  const m: any = res.metrics;
  if (isPa()) {
    const S: any = res.series;
    Object.entries(m.lossBy).forEach(([c, n]: [string, any]) => {
      if (n > 0)
        add(
          n >= 5 ? 'critical' : 'serious',
          `${n} ${n === 1 ? 'animal' : 'animals'} taken by ${PRED_NAMES[Number(c)]}.`,
          c === '0'
            ? 'Small predators work at night and from the air: a locked coop and a rooster or geese on alarm duty cut these losses.'
            : c === '1'
              ? 'Coyotes and loose dogs are stopped by a guardian dog, or one donkey, mule or llama bonded to the flock.'
              : 'Wolves, cougars and bears need two or more guardian dogs and predator-proof fencing.',
        );
    });
    if (m.totals.escapes > 0)
      add(
        'serious',
        `${m.totals.escapes} ${m.totals.escapes === 1 ? 'animal' : 'animals'} escaped.`,
        'Goats and pigs need fencing designed for goats and pigs.',
      );
    const bare: any = S.grass.filter((v: any) => v < GRASS.bare).length;
    if (bare > 3)
      add(
        bare > 10 ? 'critical' : 'serious',
        `${bare} weeks with the pasture grazed bare.`,
        'Fewer animals, more hectares, rotation, or hay.',
      );
    if (m.paddocks > 1)
      add(
        'info',
        `${m.moves} paddock moves; paddocks rested ${fmt(m.avgRest, 0)} days on average.${m.hayCuts ? ` ${m.hayCuts} hay cuts taken.` : ''}`,
        '',
      );
    if (m.phase2Weeks / m.weeks >= 0.6)
      add(
        'good',
        `The grazed paddock sat in the fast-growth phase ${fmt((m.phase2Weeks / m.weeks) * 100, 0)}% of the time.`,
        '',
      );
    if (m.totals.phase3 > 8)
      add(
        'warn',
        `${m.totals.phase3} weeks grazing stemmy, over-mature grass.`,
        'Rank grass is low in protein; animals lose condition on a full stomach.',
      );
    if (m.totals.belowResidual > 8)
      add(
        'warn',
        `${m.totals.belowResidual} weeks grazing below the residual.`,
        'Taking the sward below its residual costs weeks of slow recovery.',
      );
    if (m.end.R > 0.4)
      add(
        'serious',
        `Dewormer resistance built up: treatments ended the year only ${fmt(90 * (1 - m.end.R), 0)}% effective.`,
        'Switch to targeted worming and leave untreated animals as refugia.',
      );
    if (S.rodents) {
      const T: any = m.totals,
        rk: number = Math.max(...S.rodents),
        bits: any[] = [];
      if (T.ratFeed > 1) bits.push(`${fmt(T.ratFeed, 0)} kg of feed eaten or spoiled`);
      if (T.ratEggs > 12) bits.push(`about ${fmt(T.ratEggs / 12, 0)} dozen eggs taken`);
      if (T.ratChicks)
        bits.push(`${T.ratChicks} small or young ${T.ratChicks === 1 ? 'bird' : 'birds'} killed`);
      if (rk > 40)
        add(
          rk > 65 || T.ratChicks > 2 ? 'serious' : 'warn',
          `Rats and mice peaked at ${fmt(rk, 0)}/100${bits.length ? ': ' + bits.join(', ') : ''}.`,
          'Lidded metal bins take away the food, and barn cats kept from the start stop numbers '
        + 'building. Once a colony is dug in, cats alone rarely clear it.',
        );
      if (T.caught > 0)
        add(
          'good',
          `The barn ${res.groups.some((g: any) => g.sp.id === 'barncat' && g.n0 > 1) ? 'cats' : 'cat'} caught about ${T.caught} rats and mice.`,
          '',
        );
      if (T.poisoned)
        add(
          'serious',
          `${T.poisoned} ${T.poisoned === 1 ? 'cat or dog' : 'cats or dogs'} died of secondary poisoning.`,
          'Traps and bins do the job without leaving poisoned rats for other animals to eat.',
        );
    }
    const pk: number = Math.max(...S.parasites),
      dk: number = Math.max(...S.disease);
    if (pk > 45)
      add(
        pk > 70 ? 'serious' : 'warn',
        `Worm burden peaked at ${fmt(pk, 0)}/100.`,
        'Rotate paddocks, graze cattle after sheep, and worm by egg count.',
      );
    if (dk > 45)
      add(
        dk > 70 ? 'serious' : 'warn',
        `Disease index peaked at ${fmt(dk, 0)}/100.`,
        'Dry bedding, clean water, space, and routine vaccination.',
      );
    res.groups.forEach((g: any) => {
      const lost: [string, unknown][] = Object.entries(g.lost)
                                              .filter(([k]) => k !== 'predators' && k !== 'escaped')
                                              .sort((a, b) => (b[1] as any) - (a[1] as any));
      if (g.n === 0) add('critical', `${g.sp.name}: none left.`, '');
      else if (lost.length)
        add('serious', `${lost[0][1]} ${plural(g.sp.name, lost[0][1])} died of ${lost[0][0]}.`, '');
      if (g.sold)
        add(
          'good',
          `${g.sold} ${g.sp.id === 'sheep' ? 'lambs' : 'young birds'} sold at weaning kept the stocking honest.`,
          '',
        );
      else if (g.born > g.n0)
        add(
          'warn',
          `${g.sp.name}s went from ${g.n0} to ${g.n}.`,
          'Every birth is another mouth on the same grass and another animal to guard.',
        );
      if (g.n > 0 && g.h < 0.6 && g.top)
        add('warn', `${g.sp.name}s are in poor condition (${g.top}).`, '');
      if (g.n >= g.n0 && g.h >= 0.9) add('good', `${g.sp.name}s thrived.`, '');
    });
    Object.entries(m.potential).forEach(([k, pot]) => {
      if ((pot as any) > 0) {
        const f: number = m.totals[k] / (pot as any);
        const label: string | undefined = { eggs: 'Egg', milk: 'Milk', wool: 'Wool and fibre', honey: 'Honey' }[k];
        if (f >= 0.7) add('good', `${label} output reached ${fmt(f * 100, 0)}% of potential.`, '');
        else if (f < 0.4)
          add(
            'warn',
            `${label} output only ${fmt(f * 100, 0)}% of potential.`,
            'Hungry, stressed or sick animals stop producing before they die.',
          );
      }
    });
    if (!res.groups.length) add('info', 'No animals yet.', '');
    return F;
  }
  if (isAq()) {
    const S: any = res.series;
    const fpk: number = Math.max(...S.fnh3) * 1000;
    if (m.peak.nh3 > 0.5)
      add(
        fpk > 60 ? 'critical' : 'serious',
        `Ammonia peaked at ${fmt(m.peak.nh3, 2)} mg/L (${fmt(fpk, 0)} µg/L toxic form).`,
        'In a cycled tank ammonia never rises above trace levels. A peak means the bacteria could'
      + ' not keep up: new tank, overfeeding, overstocking or a filter that was cleaned in tap '
      + 'water.',
      );
    if (m.peak.no2 > 0.5)
      add(
        m.peak.no2 > 2 ? 'critical' : 'serious',
        `Nitrite peaked at ${fmt(m.peak.no2, 2)} mg/L.`,
        'Nitrite binds fish blood so it cannot carry oxygen. Daily water changes and a pinch of aquarium salt get fish through a spike.',
      );
    if (m.end.no3 > 80)
      add(
        'serious',
        `Nitrate finished at ${fmt(m.end.no3, 0)} mg/L.`,
        'Chronic high nitrate shortens lives and feeds algae. More or bigger water changes, fewer fish, more plants.',
      );
    else if (m.end.no3 > 40)
      add(
        'warn',
        `Nitrate finished at ${fmt(m.end.no3, 0)} mg/L, above the 40 most keepers aim under.`,
        '',
      );
    else if (res.groups.length)
      add('good', `Nitrate stayed low (ended at ${fmt(m.end.no3, 0)} mg/L).`, '');
    if (m.peak.algae > 45)
      add(
        'warn',
        `Algae reached ${fmt(m.peak.algae, 0)}/100.`,
        'Cut light to six to eight hours, add fast plants, and keep nitrate down. Grazers only polish the result.',
      );
    if (Math.min(...S.o2) < 70)
      add(
        'serious',
        `Oxygen dropped to ${fmt(Math.min(...S.o2), 0)}% saturation.`,
        'Surface agitation, cooler water and lighter stocking all raise oxygen.',
      );
    if (m.peak.disease > 50)
      add(
        m.peak.disease > 75 ? 'critical' : 'serious',
        `Disease index peaked at ${fmt(m.peak.disease, 0)}/100.`,
        'Ich, fin rot and velvet are always present at low levels; stressed fish stop fighting them off. Fix the stressor, then treat.',
      );
    else if (res.groups.some((g: any) => !has(g.sp, 'invert')) && m.peak.disease < 25)
      add('good', 'No disease got a foothold: the fish were never stressed enough.', '');
    if (Math.min(...S.ph) < 6.2)
      add(
        'serious',
        `pH crashed to ${fmt(Math.min(...S.ph), 1)}.`,
        'Nitrification produces acid. Soft water with no water changes has nothing to buffer it, and the bacteria stall below pH 6.',
      );
    res.groups.forEach((g: any) => {
      const causes: [string, unknown][] = Object.entries(g.deaths).sort((a, b) => (b[1] as any) - (a[1] as any));
      if (g.n === 0)
        add(
          'critical',
          `${g.sp.name} were wiped out${causes.length ? ' (' + causes[0][0] + ')' : g.eaten ? ' (eaten)' : ''}.`,
          '',
        );
      else if (causes.length && (causes[0][1] as any) > 0)
        add(
          'serious',
          `${causes[0][1]} ${plural(g.sp.name, causes[0][1])} died, mainly from ${causes[0][0]}.`,
          '',
        );
      if (g.eaten > 0 && g.n > 0)
        add(
          'serious',
          `${g.eaten} ${plural(g.sp.name, g.eaten)} were eaten by tankmates.`,
          'Compatibility changes as predators grow.',
        );
      if (g.born > g.n0 * 2)
        add(
          'warn',
          `${g.sp.name} multiplied from ${g.n0} to ${g.n}.`,
          'Livebearers and shrimp will fill any tank that has no predators. Plan for the numbers, '
        + 'rehome extras, or add a small predator for the fry.',
        );
      if (g.n > 0 && g.h < 0.6 && g.n === g.n0)
        add('warn', `${g.sp.name} survived but in poor condition (${g.top}).`, '');
      if (g.n === g.n0 && g.h >= 0.85) add('good', `${g.sp.name} thrived.`, '');
    });
    res.stands.forEach((st: any) => {
      if (st.B < 0.12)
        add(
          'warn',
          `${st.sp.name} melted away.`,
          'Check light, CO₂, temperature and whether something is eating or digging it up.',
        );
      else if (st.B > 0.6) add('good', `${st.sp.name} grew in well.`, '');
    });
    if (!res.groups.length && !res.stands.length) add('info', 'Nothing in the tank yet.', '');
  } else {
    const S: any = res.series;
    const dr: any = S.moisture.filter((v: any) => v < 0.35).length,
      wl: any = S.moisture.filter((v: any) => v > 1.05).length;
    if (dr > 2)
      add(
        dr > 6 ? 'serious' : 'warn',
        `${dr} weeks of drought-dry soil.`,
        'Irrigation, mulch and groundcover all stretch water between rains.',
      );
    if (wl > 2)
      add(
        wl > 6 ? 'serious' : 'warn',
        `${wl} weeks of waterlogged soil.`,
        'Roots need air. Raised beds and grit fix heavy soil; sprinklers on clay make it worse.',
      );
    const ap: number = Math.max(...S.aphids),
      sl: number = Math.max(...S.slugs),
      fg: number = Math.max(...S.fungal);
    if (ap > 40)
      add(
        ap > 70 ? 'serious' : 'warn',
        `Aphids peaked at ${fmt(ap, 0)}/100.`,
        'Aphid outbreaks collapse on their own once ladybirds, lacewings and hoverfly larvae arrive. Umbels and marigolds bring them sooner.',
      );
    if (sl > 45)
      add(
        sl > 75 ? 'serious' : 'warn',
        `Slugs peaked at ${fmt(sl, 0)}/100.`,
        'Beer traps, copper, morning watering, and ground beetles.',
      );
    if (fg > 50)
      add(
        fg > 70 ? 'serious' : 'warn',
        `Disease pressure peaked at ${fmt(fg, 0)}/100.`,
        'Space plants, water the soil not the leaves, and keep tomatoes away from potatoes.',
      );
    const nlow: any = S.nitrogen.findIndex((v: any) => v < 15);
    if (nlow >= 0)
      add(
        'warn',
        `Soil nitrogen ran out in week ${nlow + 1}.`,
        'Side-dress heavy feeders mid-season, or interplant legumes.',
      );
    const wk: number = Math.max(...S.weeds);
    if (wk > 55)
      add(
        wk > 75 ? 'serious' : 'warn',
        `Weeds peaked at ${fmt(wk, 0)}/100.`,
        'Cover the soil: mulch, groundcover, closer spacing, or a hoe once a week while the weeds are seedlings.',
      );
    if (res.plants.some((p: any) => p.sp.poll >= 0.5) && Math.max(...S.pollinators) < 40)
      add('serious', 'Few pollinators all season; bee-dependent crops set little fruit.', '');
    res.plants.forEach((p: any) => {
      const pot: number = p.sp.yieldKg * p.n0;
      const lost: [string, unknown][] = Object.entries(p.lost).sort((a, b) => (b[1] as any) - (a[1] as any));
      if (p.n === 0)
        add(
          'critical',
          `${p.sp.name} were all lost${lost.length ? ' (' + lost[0][0] + ')' : ''}.`,
          '',
        );
      else if (lost.length && (lost[0][1] as any) > 0 && lost[0][0] !== 'frost')
        add('serious', `${lost[0][1]} ${plural(p.sp.name, lost[0][1])} died (${lost[0][0]}).`, '');
      if (p.bolted)
        add('warn', `${p.sp.name} bolted in the heat.`, 'Lettuce needs shade or a cooler month.');
      if (pot > 0 && p.n > 0) {
        const f: number = p.Y / pot;
        if (f < 0.35)
          add(
            'serious',
            `${p.sp.name} gave only ${fmt(f * 100, 0)}% of its potential harvest (limited by ${p.top}).`,
            '',
          );
        else if (f >= 0.7)
          add('good', `${p.sp.name} cropped well (${fmt(f * 100, 0)}% of potential).`, '');
      }
      if (p.sp.tags.includes('invasive') && p.area > p.sp.area * 4)
        add('serious', `${p.sp.name} has spread over much of the bed.`, '');
    });
    if (!res.plants.length) add('info', 'Nothing planted yet.', '');
  }
  return F;
}
export function renderLog(): void {
  const box: any = $('#log');
  box.replaceChildren();
  const res: any = state.result;
  if (!res || !res.events.length) {
    box.append(el('div', { class: 'empty', text: 'No notable events.' }));
    return;
  }
  const cls: Record<string, any> = {
    bad: 'critical',
    death: 'critical',
    eaten: 'serious',
    warn: 'warn',
    birth: 'good',
    good: 'good',
    info: 'info',
  };
  res.events
    .slice(0, 300)
    .forEach((e: any) =>
      box.append(
        el(
          'div',
          {},
          el('span', { class: 'w', text: 'wk ' + e.week }),
          el('span', { class: 'st-' + (cls[e.type] || 'info'), text: e.text }),
        ),
      ),
    );
}
