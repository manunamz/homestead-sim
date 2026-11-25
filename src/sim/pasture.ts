import type { ByOption, Climate, Counts, Fx, Herd, PastureAnimal, PastureCond, PastureResult, PastureSeries, Products, Rng, SimEvent } from './types';
import { CLIMATES } from '../data/garden';
import { PA } from './lookup';
import {
  CAPACITY,
  FENCE,
  GRASS,
  PASTURE_GRAIN,
  PRED,
  PRED_NAMES,
  UTIL,
  WINTER,
  pastureGrowth,
  ptag,
} from './pasture-rules';
import { binom, clamp, mulberry32, plural } from './util';

/** A guardian group and how well it covers each class of predator. */
interface Guard {
  g: Herd;
  eff: number[];
}

/** A group a predator might take, weighted by number and vulnerability. */
interface Target {
  g: Herd;
  wgt: number;
}

export function simulatePasture(cond: PastureCond, stock: Counts, weeks: number, seed: number): PastureResult {
  const rng: Rng = mulberry32((seed || 1) + 777);
  const wrng: Rng = mulberry32((seed || 1) + 5151);
  const rrng: Rng = mulberry32((seed || 1) + 909);
  const openFeed: boolean = (cond.storage || 'open') === 'open',
    ratCtl: string = cond.rodents || 'none';
  const cl0: Climate = CLIMATES[cond.climate];
  const cl: Climate = {
    ...cl0,
    humidity: clamp(
      cl0.humidity + ({ dry: -0.2, normal: 0, humid: 0.2 } as Record<string, number>)[cond.humidity || 'normal']!,
      0.1,
      0.95,
    ),
  };
  const cloudF: number = ({ sunny: 1, mixed: 0.85, overcast: 0.65 } as Record<string, number>)[cond.cloud || 'sunny'];
  const sc: string = cond.scenario || 'none';
  const A: number = cond.area;
  const fence: number[] = FENCE[cond.fence],
    pred: number[] = PRED[cond.predators];
  const NP: number = Number(cond.paddocks) || 1,
    stay: number = Math.max(1, Number(cond.stay) || 7),
    browse: boolean = !!cond.browse,
    vet: string = cond.vet === 'routine' ? 'blanket' : cond.vet || 'minimal';
  const groups: Herd[] = Object.entries(stock)
    .filter(([id, n]) => n > 0 && PA[id])
    .map(([id, n]) => ({ sp: PA[id], n, n0: n, h: 0.9, lost: {}, born: 0, top: '', prod: {}, young: 0, bcs: 3, lastBirth: null }));
  const layout: string = NP > 1 ? cond.layout || 'lane' : 'lane';
  const K0: number =
    GRASS.stub + 3500 * (cond.climate === 'arid' ? 0.35 : cond.climate === 'humid' ? 1.15 : 1);
  const Kfloor: number = GRASS.stub + (K0 - GRASS.stub) * 0.3;
  const Ap: number = (A * (layout === 'lane' && NP > 1 ? 0.92 : 1)) / NP;
  const Eg: number[] = Array.from({ length: NP }, () => 0),
    G: number[] = Array.from({ length: NP }, () => 2500),
    Kp: number[] = Array.from({ length: NP }, () => K0),
    Lv: number[] = Array.from({ length: NP }, () => 6),
    rest: number[] = Array.from({ length: NP }, () => 0);
  const BW: number = ({ spring: 4, winter: 49, autumn: 30 } as Record<string, number>)[cond.birthing || 'spring'];
  const cloverF: number = ({ none: 0, some: 0.5, lots: 1 } as Record<string, number>)[cond.clover || 'some'];
  const space: string = cond.coopSpace || 'standard';
  const GRAIN: ByOption = PASTURE_GRAIN;
  const lactCurve = (s: number): number =>
    s < 0 || s > 44 ? 0 : Math.pow(Math.max(s, 0.5) / 7, 0.25) * Math.exp(0.25 * (1 - s / 7)); // Wood-style: peak about week 7, dry after week 44
  groups.forEach(g => {
    g.young = 0;
    g.bcs = 3;
    g.lastBirth = ptag(g.sp, 'dairy') ? (BW === undefined ? -20 : BW - 52) : null;
  });
  const S: Record<string, number> = { M: 0.7, P: 12, D: 8, fert: 40, R: 0.05, Ro: cond.ratStart === 'dug' ? 75 : 12 };
  let cur: number = 0,
    dayIn: number = 0,
    moves: number = 0,
    restSum: number = 0,
    hayStore: number = 0,
    hayCuts: number = 0;
  const series: PastureSeries = {
    week: [],
    temp: [],
    tmin: [],
    rain: [],
    grass: [],
    paddocks: [],
    occupied: [],
    larvae: [],
    larvaeFarm: [],
    moisture: [],
    parasites: [],
    disease: [],
    efficacy: [],
    growth: [],
    quality: [],
    alive: {},
    health: {},
    eggs: [],
    milk: [],
    wool: [],
    honey: [],
    losses: [],
    attack: [],
    util: [],
    moves: [],
    meat: [],
    hay: [],
    grain: [],
    pet: [],
    hayMade: [],
    hayStore: [],
    eggsBy: [],
    bcs: {},
    sold: {},
    batches: {},
    doses: [],
    rodents: [],
    ratFeed: [],
    caught: [],
  };
  groups.forEach(g => {
    series.alive[g.sp.id] = [];
    series.health[g.sp.id] = [];
    series.bcs[g.sp.id] = [];
    series.sold[g.sp.id] = [];
    series.batches[g.sp.id] = [];
  });
  const events: SimEvent[] = [];
  const ev = (w: number, type: string, text: string, fx?: Fx): number => events.push({ week: w + 1, type, text, fx });
  const flags: Record<string, any> = {};
  const once = (k: string, w: number, type: string, text: string): void => {
    if (!flags[k]) {
      flags[k] = true;
      ev(w, type, text);
    }
  };
  const okWeeks: Counts = { grass: 0, parasites: 0, disease: 0, fed: 0, phase2: 0, rodents: 0 };
  const totals: Record<string, any> = {
    eggsBy: {},
    hayMade: 0,
    pet: 0,
    eggs: 0,
    milk: 0,
    wool: 0,
    honey: 0,
    meat: 0,
    predLoss: 0,
    escapes: 0,
    phase3: 0,
    belowResidual: 0,
    eaten: 0,
    removed: 0,
    hay: 0,
    grain: 0,
    potMilk: 0,
    bloat: 0,
    ratFeed: 0,
    ratEggs: 0,
    ratChicks: 0,
    caught: 0,
    poisoned: 0,
    catChicks: 0,
  };
  const lossBy: Counts = {};
  const mid: number = (cl.peak + WINTER[cond.climate]) / 2,
    amp: number = (cl.peak - WINTER[cond.climate]) / 2;
  const nOf = (id: string): number => {
    const g: Herd | undefined = groups.find(x => x.sp.id === id);
    return g ? g.n : 0;
  };
  const cnt = (f: (sp: PastureAnimal) => boolean): number => groups.filter(g => g.n > 0 && f(g.sp)).reduce((s, g) => s + g.n, 0);
  const growthRate: (g: number, k: number, env: number) => number = pastureGrowth; // the s-curve
  const quality = (g: number): number =>
    g > GRASS.p3 ? clamp(1 - (g - GRASS.p3) / 2200, 0.7, 1) : g < GRASS.bare ? 0.85 : 1;
  for (let w: number = 0; w < weeks; w++) {
    let T: number =
      mid +
      amp * Math.sin((2 * Math.PI * (w - 3)) / 52) +
      (wrng() - 0.5) * 5 +
      (cond.tempShift || 0) -
      (1 - cloudF!) * 3;
    let rainMul: number = 1;
    const yw: number = w % 52;
    if (sc === 'drought' && yw >= 14 && yw <= 24) {
      rainMul = 0.1;
      T += 2;
      once('sc', w, 'warn', 'Summer drought: the grass stops');
    }
    if (sc === 'wet' && yw >= 10 && yw <= 22) {
      rainMul = 2.2;
      once('sc', w, 'warn', 'Wet summer: mud and worms');
    }
    if (sc === 'heatwave' && yw >= 16 && yw <= 18) {
      T += 8;
      once('sc', w, 'warn', 'Heatwave');
    }
    if (sc === 'hardwinter' && yw >= 38 && yw <= 48) {
      T -= 6;
      once('sc', w, 'warn', 'Hard winter: deep cold and no grazing');
    }
    const Tmin: number = T - 6 + (wrng() - 0.5) * 3;
    let rain: number = cond.rain * rainMul * Math.exp((wrng() - 0.5) * 1.2);
    const rr: number = wrng();
    if (rr < 0.08 && rainMul >= 1) rain *= 2.8;
    else if (rr < 0.2) rain *= 0.1;
    const ET: number = 20 * clamp(T / 22, 0.3, 1.8) * (1 - cl.humidity * 0.25);
    S.M = clamp(S.M + (rain - ET) / 120, 0.02, 1.3);
    const wet: boolean = S.M > 0.95,
      cold: boolean = T < 5,
      dry: boolean = S.M < 0.3;
    const flush: number = yw >= 6 && yw <= 16 ? 1.3 : yw >= 34 && yw <= 42 ? 1.1 : 1;
    const fT: number =
      (T < 5 ? 0 : T < 15 ? (T - 5) / 10 : T < 26 ? 1 : clamp(1 - (T - 26) / 12, 0.1, 1)) *
      (0.7 + 0.3 * cloudF!) *
      flush;
    const fM: number = clamp(S.M / 0.6, 0.1, 1) * (S.M > 1.1 ? 0.7 : 1);
    const fN: number = 0.7 + 0.3 * clamp((S.fert + cloverF! * 25) / 60, 0, 1);
    const env: number = fT * fM * fN;
    const hiveBonus: number = nOf('hive') > 0 ? 1.05 : 1;
    let grainDay: number = 0,
      ratSpoil: number = 0;
    // daily grazing and growth across paddocks (the management core)
    const lactF = (g: Herd): number =>
      g.lastBirth != null && w - g.lastBirth >= 0 && w - g.lastBirth < 14 ? 1.25 : 1;
    const heads = (g: Herd): number => Math.max(0, g.n - g.young) + Math.min(g.young, g.n) * 0.4;
    const cattleD: number = groups.filter(
      g => g.n > 0 && (ptag(g.sp, 'cattle') || ptag(g.sp, 'equine')) && !ptag(g.sp, 'camelid'),
    )
                                  .reduce((s, g) => s + heads(g) * g.sp.dm * lactF(g), 0);
    const smallD: number = groups.filter(g => g.n > 0 && (ptag(g.sp, 'smallrum') || ptag(g.sp, 'camelid')))
                                 .reduce(
                                   (s, g) =>
                                     s +
                                     heads(g) *
                                       g.sp.dm *
                                       lactF(g) *
                                       ((g.sp.id === 'goat' || g.sp.id === 'dairygoat') && browse ? 0.4 : 1),
                                   0,
                                 );
    const otherD: number = groups.filter(
      g =>
        g.n > 0 &&
        !ptag(g.sp, 'cattle') &&
        !ptag(g.sp, 'equine') &&
        !ptag(g.sp, 'smallrum') &&
        !ptag(g.sp, 'camelid'),
    )
                                 .reduce((s, g) => s + g.n * g.sp.dm, 0);
    let fromStore: number = 0;
    let feedCover: number =
      cond.feed === 'always'
        ? 0.6
        : cond.feed === 'winter' && (cold || G.reduce((a, b) => a + b, 0) / NP < GRASS.p2 - 100)
          ? 0.9
          : 0;
    const needHay: boolean = cold || G.reduce((a, b) => a + b, 0) / NP < GRASS.p2 - 100;
    if (needHay && hayStore > 0) {
      const dailyNeed: number = cattleD + smallD + otherD;
      const canCover: number = clamp(hayStore / (dailyNeed * 7 || 1), 0, 1);
      feedCover = Math.max(feedCover, 0.9 * canCover);
      hayStore = Math.max(0, hayStore - dailyNeed * 7 * canCover);
      fromStore = dailyNeed * 7 * canCover;
    }
    {
      const need: number = (cattleD + smallD + otherD) * 7 * feedCover;
      totals.hay += Math.max(0, need - fromStore);
      const grainWk: number = groups.reduce(
        (s, g) =>
          s +
          (g.n > 0 && GRAIN[g.sp.id]
            ? (g.n -
                (['pig', 'dairycow', 'dairygoat'].includes(g.sp.id)
                  ? 0.8 * Math.min(g.young, g.n)
                  : 0)) *
              GRAIN[g.sp.id] *
              7 *
              (cond.feed === 'none' &&
              !ptag(g.sp, 'grainFed') &&
              !ptag(g.sp, 'dog') &&
              !ptag(g.sp, 'cat')
                ? 0.3
                : 1)
            : 0),
        0,
      );
      totals.pet += groups.reduce(
        (s, g) => s + (ptag(g.sp, 'dog') || ptag(g.sp, 'cat') ? g.n * GRAIN[g.sp.id] * 7 : 0),
        0,
      );
      ratSpoil = ((grainWk * 0.3 * S.Ro) / 100) * (openFeed ? 1 : 0.35);
      totals.grain += grainWk + ratSpoil;
      totals.ratFeed += ratSpoil;
      grainDay =
        groups.reduce(
          (s, g) =>
            s +
            (g.n > 0 && !ptag(g.sp, 'dog') && !ptag(g.sp, 'cat') ? g.n * (GRAIN[g.sp.id] || 0) : 0),
          0,
        ) * (grainWk > 0 ? 1 : 0);
    }
    let fedSum: number = 0,
      qSum: number = 0,
      growthSum: number = 0;
    const residual: number = cattleD > 0 && smallD === 0 ? GRASS.cattle + 200 : GRASS.p2;
    for (let d: number = 0; d < 7; d++) {
      // leader-follower: cattle and horses take first (cannot graze below ~1500), sheep, goats, alpacas follow (down to ~1100)
      const util: number = UTIL[NP] || 0.6; // grass removed per kg eaten is 1/util
      const avail1: number = Math.max(0, G[cur] - GRASS.cattle) * Ap * util,
        want1: number = cattleD * (1 - feedCover);
      const eat1: number = Math.min(avail1, want1);
      const avail2: number = Math.max(0, G[cur] - eat1 / util / Ap - GRASS.sheep) * Ap * util,
        want2: number = (smallD + otherD) * (1 - feedCover);
      const eat2: number = Math.min(avail2, want2);
      const fed: number =
        want1 + want2 > 0
          ? (eat1 + eat2 + feedCover * (cattleD + smallD + otherD)) /
            (cattleD + smallD + otherD || 1)
          : 1;
      fedSum += clamp(fed, 0, 1) / 7;
      qSum += quality(G[cur]) / 7;
      G[cur] = Math.max(GRASS.stub + 100, G[cur] - (eat1 + eat2) / util / Ap);
      totals.eaten += eat1 + eat2;
      totals.removed += (eat1 + eat2) / util; // set-stocked animals trample, foul and leave more than they eat
      if (cond.haycut) {
        for (let i: number = 0; i < NP; i++) {
          if (i !== cur && G[i] > GRASS.p3 + 400 && env > 0.4 && NP > 1) {
            hayStore += (G[i] - GRASS.p2 - 500) * Ap * 0.75;
            totals.hayMade += (G[i] - GRASS.p2 - 500) * Ap * 0.75;
            G[i] = GRASS.p2 + 500;
            hayCuts++;
          }
        }
      }
      // trampling and rooting damage to the occupied paddock's capacity
      const density: number = groups.reduce((s, g) => s + g.n * g.sp.au, 0) / Ap;
      if (nOf('pig') > 0)
        Kp[cur] = Math.max(Kfloor, Kp[cur] - ((K0 - GRASS.stub) * 0.0017 * nOf('pig')) / Ap);
      if (wet && density > 4)
        Kp[cur] = Math.max(
          GRASS.stub + (K0 - GRASS.stub) * 0.5,
          Kp[cur] - (K0 - GRASS.stub) * 0.0013,
        );
      if (G[cur] < GRASS.bare) Kp[cur] = Math.max(Kfloor, Kp[cur] - (K0 - GRASS.stub) * 0.002);
      // growth everywhere (s-curve), recovery of capacity on rested paddocks
      for (let i: number = 0; i < NP; i++) {
        const gr: number = growthRate(G[i], Kp[i], env);
        G[i] = Math.min(Kp[i], G[i] + gr);
        growthSum += gr / NP;
        if (i !== cur) {
          rest[i]++;
          if (Kp[i] < K0 * hiveBonus) Kp[i] = Math.min(K0 * hiveBonus, Kp[i] * 1.0012);
        }
      }
      // larvae: deposited by small ruminants where they stand, die with time, heat, drought and frost, hoovered up by cattle and horses
      const smallN: number = cnt((sp: PastureAnimal) => ptag(sp, 'smallrum'));
      const deadEnd: boolean = cattleD > 0;
      for (let i: number = 0; i < NP; i++) {
        let decay: number =
          0.012 +
          0.0022 * Math.max(0, T - 5) +
          (T > 28 ? 0.02 : 0) +
          (dry && T > 15 ? 0.03 : 0) -
          (wet && T < 26 ? 0.006 : 0);
        decay = Math.max(0.008, decay);
        if (i === cur && deadEnd) decay += 0.05;
        Lv[i] = clamp(Lv[i] * (1 - decay), 0.5, 100);
      }
      for (let i: number = 0; i < NP; i++) {
        const hatch: number = Eg[i] * clamp((T - 6) / 90, 0, 0.18);
        Eg[i] = Math.max(0, Eg[i] * 0.97 - hatch);
        Lv[i] = clamp(Lv[i] + hatch, 0.5, 100);
      } // dung eggs take a week or so of warmth to become infective, so a short stay leaves before they do
      if (smallN > 0)
        Eg[cur] = Math.min(
          200,
          Eg[cur] +
            (smallN / Ap) * (0.25 + S.P / 100) * 0.6 * (T > 8 ? 1 : 0.15) * (S.M < 0.25 ? 0.4 : 1),
        );
      // move?
      dayIn++;
      if (NP > 1 && (dayIn >= stay || (G[cur] < residual && dayIn >= 1))) {
        let best: number = cur;
        for (let i: number = 0; i < NP; i++) if (G[i] > G[best]) best = i;
        if (best !== cur) {
          restSum += rest[best];
          rest[best] = 0;
          cur = best;
          moves++;
          dayIn = 0;
        } else dayIn = Math.min(dayIn, stay - 1);
      }
    }
    const farmG: number = G.reduce((a, b) => a + b, 0) / NP;
    const hunger: number = clamp(1 - fedSum, 0, 1);
    const q: number = qSum;
    if (hunger < 0.2) okWeeks.fed++;
    if (farmG >= GRASS.p2 && farmG <= GRASS.p3 + 200) okWeeks.grass++;
    if (G[cur] >= GRASS.p2 && G[cur] <= GRASS.p3) okWeeks.phase2++;
    if (G[cur] > GRASS.p3) totals.phase3++;
    if (G[cur] < residual) totals.belowResidual++;
    if (farmG < GRASS.bare)
      once('bare' + Math.floor(w / 8), w, 'bad', 'Overgrazed: the sward is eaten to the roots');
    if (G[cur] > GRASS.p3 + 300 && env > 0.5)
      once(
        'rank' + Math.floor(w / 10),
        w,
        'warn',
        'Grass has gone stemmy and seedy: past the fast-growth phase',
      );
    const AU: number = groups.reduce(
      (s, g) => s + (Math.max(0, g.n - g.young) + Math.min(g.young, g.n) * 0.4) * g.sp.au,
      0,
    );
    const stockingRatio: number = AU / (A * CAPACITY[cond.climate]);
    S.fert = clamp(
      S.fert + (AU / A) * 1.5 * (NP >= 4 ? 1.1 : 1) - S.fert * 0.03 - (rain > 35 ? 3 : 0),
      10,
      120,
    );
    // worms and disease
    const smallRum: number = cnt((sp: PastureAnimal) => ptag(sp, 'smallrum'));
    const cattleN: number = cnt((sp: PastureAnimal) => ptag(sp, 'cattle') || ptag(sp, 'equine'));
    const guineas: number = nOf('guinea');
    const infect: number =
      smallRum > 0 ? (Lv[cur] / 100) * 0.5 * (T > 8 ? 1 : 0.3) * (guineas >= 4 ? 0.85 : 1) : 0;
    S.P += infect * 30 * (1 - S.P / 100) - S.P * 0.05 - (cold ? S.P * 0.04 : 0);
    const eff: number = 0.9 * (1 - S.R);
    if (vet === 'blanket' && w % 8 === 4 && smallRum > 0) {
      S.P *= 1 - eff;
      S.R = clamp(S.R + 0.03, 0, 0.9);
      totals.doses = (totals.doses || 0) + smallRum;
      ev(w, 'info', `Whole flock wormed (dewormer ${Math.round(eff * 100)}% effective)`);
    }
    if (vet === 'targeted' && S.P > 35 && smallRum > 0) {
      S.P *= 1 - eff;
      S.R = clamp(S.R + 0.006, 0, 0.9);
      totals.doses = (totals.doses || 0) + Math.ceil(smallRum * 0.3);
      ev(
        w,
        'info',
        `Wormed the animals that needed it (dewormer ${Math.round(eff * 100)}% effective)`,
      );
    }
    S.P = clamp(S.P, 2, 100);
    const poultryN: number = cnt((sp: PastureAnimal) => ptag(sp, 'poultry'));
    // rats and mice: the food sets the ceiling; cats hold numbers down but work poorly against a dug-in colony (Elton 1953)
    const nCats: number = nOf('barncat');
    {
      const grainF: number = grainDay / (grainDay + 0.7),
        hayF: number = cond.feed !== 'none' && (cold || cond.feed === 'always') ? 0.1 : 0;
      const KR: number =
        100 *
        clamp(
          0.06 +
            (openFeed ? 0.85 : 0.28) * grainF +
            hayF +
            (cold && cond.shelter !== 'none' ? 0.08 : 0),
          0.05,
          1,
        );
      const catEff: number = (1 - Math.exp(-1.2 * nCats)) * ({ none: 0.4, shed: 0.8, barn: 1 } as Record<string, number>)[cond.shelter]!;
      const dug: number = S.Ro > 50 ? 0.22 : 1;
      const kCat: number = 0.2 * catEff * dug,
        kTrap: number = ratCtl === 'traps' ? 0.08 : 0,
        kBait: number = ratCtl === 'bait' && S.Ro > 12 ? 0.35 : 0;
      const caught: number = Math.round(S.Ro * kCat * 1.5 * (0.7 + 0.6 * rrng()));
      totals.caught += caught;
      S.Ro += 0.24 * S.Ro * (1 - S.Ro / KR) - S.Ro * (kCat + kTrap + kBait);
      S.Ro = clamp(S.Ro, 2, 100);
      if (caught > 0 && w - (flags.hunt ?? -9) >= 5) {
        flags.hunt = w;
        ev(
          w,
          'good',
          `${nCats > 1 ? 'The barn cats' : 'The barn cat'} caught ${caught} ${caught === 1 ? 'mouse' : 'rats and mice'} this week`,
          { fx: 'hunt', sp: 'barncat', n: caught },
        );
      }
      if (S.Ro > 40) {
        if (w - (flags.rat ?? -9) >= 8) {
          flags.rat = w;
          ev(
            w,
            'bad',
            S.Ro > 65
              ? 'Rats everywhere: in the feed, under the coop and out in daylight'
              : 'Rats and mice have moved into the feed store',
            { fx: 'rats', n: Math.round(S.Ro / 10) },
          );
        }
      }
      if (S.Ro > 40) {
        groups.forEach(g => {
          const chicks: number =
            g.sp.id === 'hen'
              ? clamp(g.n - g.n0, 0, g.hatch != null && w - g.hatch < 8 ? 99 : 0)
              : ['quail', 'broiler'].includes(g.sp.id)
                ? g.n
                : 0;
          if (
            g.n <= 0 ||
            chicks <= 0 ||
            rrng() >= ((0.14 * S.Ro) / 100) * (cond.shelter === 'barn' ? 0.6 : 1)
          )
            return;
          const k: number = Math.min(chicks, 1 + Math.floor(rrng() * 2));
          g.n -= k;
          g.lost.rats = (g.lost.rats || 0) + k;
          totals.ratChicks += k;
          ev(
            w,
            'death',
            `Rats killed ${k} ${g.sp.id === 'hen' ? (k > 1 ? 'chicks' : 'chick') : plural(g.sp.name, k)} in the night`,
            { fx: 'ratkill', sp: g.sp.id, n: k },
          );
        });
      }
      groups.forEach(g => {
        if (g.n <= 0 || nCats <= 0) return;
        const chicks: number =
          g.sp.id === 'hen'
            ? g.hatch != null && w - g.hatch < 6
              ? g.n - g.n0
              : 0
            : g.sp.id === 'quail' && cond.shelter !== 'barn'
              ? g.n
              : 0;
        if (chicks > 0 && rrng() < 0.1) {
          g.n--;
          g.lost['the cat'] = (g.lost['the cat'] || 0) + 1;
          totals.catChicks++;
          ev(w, 'warn', `The barn cat took a ${g.sp.id === 'hen' ? 'chick' : 'quail'}`, {
            fx: 'catkill',
            sp: g.sp.id,
            n: 1,
          });
        }
      });
      if (kBait)
        groups.forEach(g => {
          const r: number = ptag(g.sp, 'cat') ? 0.06 : ptag(g.sp, 'dog') ? 0.012 : 0;
          if (r <= 0 || g.n <= 0) return;
          const k: number = binom(g.n, r, rrng);
          if (k > 0) {
            g.n -= k;
            g.lost['rat poison'] = (g.lost['rat poison'] || 0) + k;
            totals.poisoned += k;
            ev(w, 'death', `${k} ${plural(g.sp.name, k)} died after eating poisoned rats`, {
              fx: 'die',
              sp: g.sp.id,
              n: k,
            });
          }
        });
      if (S.Ro < 40) okWeeks.rodents++;
    }
    const dungBreak: boolean = poultryN > 0 && cattleN > 0;
    const dGrow: number =
      0.05 +
      (wet && cold ? 0.08 : 0) +
      (cond.water === 'pond' && cattleN > 0 ? 0.04 : 0) +
      (cond.water === 'none' || !(NP === 1 || layout !== 'corner' || cur === 0) ? 0.15 : 0) +
      (poultryN / Math.max(0.2, A) > 60 ? 0.06 : 0) +
      (space === 'cramped' && poultryN > 0 ? 0.04 : 0) +
      (cond.shelter === 'none' && (wet || cold) ? 0.05 : 0) +
      (0.06 * S.Ro) / 100 +
      (vet === 'minimal' ? 0.03 : 0) -
      (dungBreak ? 0.02 : 0) -
      (NP > 1 ? 0.015 : 0);
    S.D += S.D * dGrow * (1 - S.D / 100) - S.D * 0.1 - (vet !== 'minimal' ? S.D * 0.05 : 0);
    S.D = clamp(S.D, 2, 100);
    if (S.P > 45)
      once(
        'para' + Math.floor(w / 10),
        w,
        'bad',
        'Worm burden climbing: pale gums and scouring in the sheep and goats',
      );
    if (S.D > 45) once('dis' + Math.floor(w / 10), w, 'bad', 'Disease outbreak in the stock');
    if (S.R > 0.5)
      once(
        'resist',
        w,
        'bad',
        `Dewormer resistance: treatments now only ${Math.round(0.9 * (1 - S.R) * 100)}% effective`,
      );
    if (S.P < 40) okWeeks.parasites++;
    if (S.D < 40) okWeeks.disease++;
    // guardians and predation
    const vulnerableAU: number = groups.filter(g => g.sp.vuln[1] >= 0.4).reduce((s, g) => s + g.n, 0);
    const guardEff: Guard[] = [];
    groups.forEach(g => {
      if (!g.sp.guard || g.n <= 0) return;
      let e: number[] = g.sp.guard.slice();
      if (g.sp.lone && g.n > 1) e = e.map(v => v * 0.45);
      if (g.sp.lone && cond.predators === 'high') e[1] *= 0.6;
      /* packs overwhelm a single donkey or llama */ if (g.sp.id === 'lgd') {
        const need: number = Math.max(1, vulnerableAU / 40 + A / 8);
        const cov: number = clamp(g.n / need, 0, 1);
        e = e.map(v => v * cov);
        if (g.n >= 2) e[2] = 0.85 * cov;
      }
      if (g.sp.alarm) e = e.map(v => v * clamp(g.n / 2, 0, 1));
      guardEff.push({ g, eff: e });
    });
    const covFor = (sp: PastureAnimal, c: number): number => {
      let p: number = 1;
      guardEff.forEach(({ g, eff }) => {
        if (g.sp.alarm && !ptag(sp, 'poultry')) return;
        p *= 1 - eff[c];
      });
      return 1 - p;
    };
    let attackClass: number = -1;
    for (let c: number = 0; c < 3; c++) {
      const base: number =
        pred[c] *
        (c === 0 && (yw > 44 || yw < 6) ? 1.2 : 1) *
        (c === 1 && yw >= 14 && yw <= 26 ? 1.3 : c === 1 ? 0.9 : 1);
      if (base <= 0) continue;
      if (rng() < base * (1 - fence[c])) {
        const targets: Target[] = groups.filter(g => g.n > 0 && g.sp.vuln[c] > 0)
                                        .map(g => ({ g, wgt: g.n * g.sp.vuln[c] }));
        const tot: number = targets.reduce((s: number, t: Target) => s + t.wgt, 0);
        if (tot > 0) {
          let r: number = rng() * tot;
          const t: Target = targets.find((t: Target) => (r -= t.wgt) <= 0) || targets[targets.length - 1];
          const coopF: number =
            (ptag(t.g.sp, 'poultry') || ptag(t.g.sp, 'hutch')) && c === 0
              ? ptag(t.g.sp, 'hutch')
                ? cond.shelter === 'barn'
                  ? 0.08
                  : 0.3
                : cond.shelter === 'barn'
                  ? 0.2
                  : 1.4
              : 1;
          if (rng() < t.g.sp.vuln[c] * (1 - covFor(t.g.sp, c)) * coopF) {
            const k: number = Math.min(
              t.g.n,
              1 +
                Math.floor(
                  rng() *
                    (c === 2 ? 3 : ptag(t.g.sp, 'poultry') ? (cond.shelter === 'barn' ? 1 : 4) : 2),
                ),
            );
            /* a locked coop limits a raid to one bird caught out by day */ t.g.n -= k;
            t.g.lost.predators = (t.g.lost.predators || 0) + k;
            totals.predLoss += k;
            lossBy[c] = (lossBy[c] || 0) + k;
            attackClass = c;
            ev(
              w,
              'death',
              `${PRED_NAMES[c].replace(/^./, ch => ch.toUpperCase())} took ${k} ${plural(t.g.sp.name, k)}`,
              { fx: 'pred', sp: t.g.sp.id, n: k, c },
            );
          }
        }
      }
    }
    groups.forEach(g => {
      if (g.n <= 0) return;
      let esc: number = 0;
      if (ptag(g.sp, 'escapes') && cond.fence === 'basic') esc = 0.04;
      if (ptag(g.sp, 'escapes') && cond.fence === 'none') esc = 0.15;
      if (ptag(g.sp, 'rooter') && cond.fence === 'basic') esc = 0.03;
      if (
        cond.fence === 'none' &&
        !ptag(g.sp, 'hutch') &&
        !ptag(g.sp, 'bees') &&
        !ptag(g.sp, 'dog') &&
        !ptag(g.sp, 'cat')
      )
        esc = Math.max(esc, 0.06);
      if (esc > 0) {
        const k: number = binom(g.n, esc, rng);
        if (k > 0) {
          g.n -= k;
          g.lost.escaped = (g.lost.escaped || 0) + k;
          totals.escapes += k;
          ev(w, 'warn', `${k} ${plural(g.sp.name, k)} escaped through the fence`, {
            fx: 'escape',
            sp: g.sp.id,
            n: k,
          });
        }
      }
    });
    // bloat: ruminants gorging on lush, clover-rich regrowth
    if (cloverF! > 0) {
      groups.forEach(g => {
        if (g.n <= 0 || !(ptag(g.sp, 'cattle') || ptag(g.sp, 'smallrum')) || g.sp.id === 'goat')
          return;
        const lushNow: boolean = env > 0.6 && G[cur] > GRASS.p2 + 300 && G[cur] < GRASS.p3 + 300;
        const risk: number =
          (cloverF! >= 1 ? 0.05 : 0.006) *
          (lushNow ? 1 : 0.1) *
          (NP > 1 ? 1.3 : 1) *
          (cond.feed === 'always' ? 0.4 : 1) *
          (wet ? 1.4 : 1);
        if (rng() < risk) {
          const k: number = Math.min(g.n, 1 + Math.floor(rng() * (g.sp.au >= 1 ? 1 : 3)));
          g.n -= k;
          g.lost.bloat = (g.lost.bloat || 0) + k;
          totals.bloat += k;
          ev(
            w,
            'death',
            `Bloat: ${k} ${plural(g.sp.name, k)} died after gorging on wet, lush clover`,
            { fx: 'die', sp: g.sp.id, n: k, how: 'bloat' },
          );
        }
      });
    }
    // access to shelter and water from the paddock in use
    const reach: Record<string, boolean> = {
      shelter: NP === 1 || layout === 'lane' || cur === 0,
      water: NP === 1 || layout !== 'corner' || cur === 0,
    };
    const shelterFor = (sp: PastureAnimal): string =>
      sp.coop || ptag(sp, 'hutch') || reach.shelter ? cond.shelter : 'none';
    if (!reach.water)
      once('nowater' + Math.floor(w / 6), w, 'bad', 'The mob is in a paddock with no water');
    // stress and health
    groups.forEach(g => {
      const sp: PastureAnimal = g.sp;
      if (g.n <= 0) return;
      const st: Counts = {};
      const shel: string = shelterFor(sp);
      st.hunger =
        sp.dm > 0 && !ptag(sp, 'poultry') && !ptag(sp, 'hutch')
          ? hunger + (1 - q) * (ptag(sp, 'cattle') || (sp.prod && sp.prod.milk) ? 0.6 : 0.3)
          : cond.feed === 'none' && (ptag(sp, 'poultry') || ptag(sp, 'hutch'))
            ? 0.3
            : 0;
      st.cold =
        Tmin < sp.cold
          ? clamp((sp.cold - Tmin) / 10, 0, 0.6) *
            (shel === 'none' ? 1 : shel === 'shed' ? 0.5 : 0.2)
          : 0;
      const Teff: number = T + (ptag(sp, 'cattle') || ptag(sp, 'poultry') ? (cl.humidity - 0.5) * 8 : 0);
      st.heat =
        Teff > sp.heat ? clamp((Teff - sp.heat) / 8, 0, 0.8) * (shel === 'none' ? 1 : 0.45) : 0; // humid heat (THI) hits cattle and poultry hardest
      st['foot rot'] =
        ptag(sp, 'smallrum') && S.M > 0.95 && T > 10 ? (vet === 'minimal' ? 0.18 : 0.05) : 0;
      if (st['foot rot'] > 0.1)
        once(
          'footrot' + Math.floor(w / 12),
          w,
          'bad',
          'Foot rot: lame sheep and goats on warm, wet ground, and no one trimming or footbathing',
        );
      if (ptag(sp, 'grainFed') && cond.feed === 'none') st.hunger = Math.max(st.hunger || 0, 0.5);
      st.rain = sp.rainHater && wet && shel === 'none' ? 0.2 : 0;
      st.exposure = (sp.shelter || sp.coop) && shel === 'none' ? 0.15 : 0;
      st.thirst = cond.water === 'none' ? 0.6 : 0;
      st["couldn't reach the water trough"] =
        cond.water !== 'none' && !reach.water && !sp.coop && !ptag(sp, 'hutch') && !ptag(sp, 'bees')
          ? 0.45
          : 0;
      st.flystrike =
        (sp.id === 'sheep' || sp.id === 'ram') && T > 18 && wet && vet === 'minimal' ? 0.2 : 0;
      if (st.flystrike)
        once(
          'fly' + Math.floor(w / 10),
          w,
          'bad',
          'Flystrike in the sheep: warm, wet and no one checking fleeces',
        );
      st.loneliness = g.n < sp.social ? 0.25 : 0;
      if (sp.id === 'horse' && g.n < 2 && nOf('donkey') + nOf('mule') + nOf('cow') > 0)
        st.loneliness = 0.05;
      if (
        ptag(sp, 'camelid') &&
        g.n < 2 &&
        groups.some(o => o !== g && o.n > 0 && ptag(o.sp, 'camelid'))
      )
        st.loneliness = 0;
      st.parasites = ptag(sp, 'smallrum')
                    ? (S.P / 100) * (sp.id === 'goat' ? (browse ? 0.35 : 0.5) : 0.4)
                    : ptag(sp, 'camelid')
                    ? (S.P / 100) * 0.3
                    : ptag(sp, 'cattle') || ptag(sp, 'equine')
                    ? (S.P / 100) * 0.1
                    : 0;
      st.disease =
        (S.D / 100) * (ptag(sp, 'poultry') ? 0.5 : 0.3) +
        (sp.id === 'turkey' && nOf('hen') + nOf('rooster') > 0 ? 0.55 : 0);
      st.crowding = stockingRatio > 1.2 ? clamp((stockingRatio - 1.2) * 0.3, 0, 0.5) : 0;
      let agg: number = 0;
      if (ptag(sp, 'poultry')) agg += ({ roomy: -0.05, standard: 0, cramped: 0.25 } as Record<string, number>)[space]!;
      if (ptag(sp, 'male') && g.n > 1 && sp.id !== 'rooster') agg += 0.4;
      if (sp.id === 'rooster') {
        const hens: number = nOf('hen');
        if (g.n > Math.max(1, Math.floor(hens / 8))) agg += 0.4;
      }
      if (sp.id === 'hen' && nOf('rooster') > Math.max(1, Math.floor(g.n / 8))) agg += 0.25;
      if (ptag(sp, 'poultry') && !ptag(sp, 'bully') && nOf('goose') > 0) agg += 0.1;
      if (sp.id === 'sheep' && nOf('goat') > 0 && cold) agg += 0.1;
      if (ptag(sp, 'dog') && groups.some(o => o.n > 0 && ptag(o.sp, 'dogHater'))) agg += 0.5;
      if (ptag(sp, 'dogHater') && nOf('lgd') > 0) agg += 0.15;
      if (ptag(sp, 'dog') && nOf('llama') > 0) agg += 0.2;
      if (ptag(sp, 'poultry') && nOf('pig') > 0) agg += 0.1;
      st.conflict = clamp(agg, 0, 1);
      const total: number = Math.min(
        1.6,
        Object.values(st).reduce((a: number, b: number) => a + b, 0),
      );
      g.stressMap = st;
      let top: string = '',
        tv: number = 0.05;
      for (const [k, v] of Object.entries(st))
        if (v > tv) {
          tv = v;
          top = k;
        }
      g.top = top;
      g.h = clamp(g.h + 0.08 * (1 - g.h) - 0.12 * total, 0, 1);
      g.bcs +=
        (1.2 +
          3.6 * clamp((1 - st.hunger) * (0.4 + 0.6 * g.h), 0, 1) +
          (cond.feed === 'always' && sp.dm > 0 ? 0.4 : 0) -
          g.bcs) *
        0.12;
      g.bcs = clamp(g.bcs, 1, 5);
      const p: number = g.h < 0.35 ? Math.pow((0.35 - g.h) / 0.35, 2) * 0.25 : 0;
      const dead: number = binom(g.n, p, rng);
      if (dead > 0) {
        g.n -= dead;
        g.lost[top || 'stress'] = (g.lost[top || 'stress'] || 0) + dead;
        ev(w, 'death', `${dead} ${plural(sp.name, dead)} died (${top})`, {
          fx: 'die',
          sp: sp.id,
          n: dead,
        });
      }
      if (ptag(sp, 'poultry') && nOf('pig') > 0 && rng() < 0.06) {
        const k: number = Math.min(g.n, 1);
        g.n -= k;
        g.lost['being eaten by pigs'] = (g.lost['being eaten by pigs'] || 0) + k;
      }
    });
    groups.forEach(g => {
      const sp: PastureAnimal = g.sp;
      if (g.n <= 0 || g.h < 0.5) return;
      let births: number = 0;
      const dam: boolean =
        sp.id === 'sheep'
          ? nOf('ram') > 0
          : ['goat', 'dairygoat', 'cow', 'dairycow', 'pig'].includes(sp.id);
      if (dam && BW !== undefined && (yw === BW || (sp.id === 'pig' && yw === (BW + 26) % 52))) {
        const litter: number =
          { sheep: 1.5, goat: 1.6, dairygoat: 1.7, cow: 0.92, dairycow: 0.92, pig: 8 }[sp.id]! *
          clamp(0.55 + 0.25 * (g.bcs - 2), 0.45, 1.2);
        births = Math.round(Math.max(0, g.n - g.young) * litter * g.h);
        g.lastBirth = w;
        const harsh: boolean = Tmin < 2 || wet;
        const lossF: number = harsh
                             ? ({ none: 0.3, shed: 0.1, barn: 0.03 } as Record<string, number>)[shelterFor(sp)]! * (sp.au >= 1 ? 0.5 : 1)
                             : 0.02;
        if (births > 0 && lossF > 0.025) {
          const lost: number = Math.round(births * lossF);
          births -= lost;
          g.lost['born into bad weather'] = (g.lost['born into bad weather'] || 0) + lost;
          if (lost > 0)
            ev(
              w,
              'death',
              // eslint-disable-next-line hard/max-len -- one whole message
              `${lost} newborn ${sp.id === 'sheep' ? 'lambs' : sp.id === 'pig' ? 'piglets' : sp.au >= 1 ? 'calves' : 'kids'} lost to cold and wet${shelterFor(sp) === 'none' ? ' with no shelter' : ''}`,
            );
        }
        if (g.bcs < 2.2)
          once(
            'thin' + sp.id + w,
            w,
            'warn',
            `${sp.name}s went into birthing thin (condition ${g.bcs.toFixed(1)} of 5): fewer twins`,
          );
      }
      if (sp.id === 'hen' && nOf('rooster') > 0 && w % 26 === 14 && T > 12)
        births = Math.round(g.n * 0.3 * g.h);
      if (sp.id === 'rabbit' && g.n >= 2 && w % 6 === 5 && T > 0 && T < 28)
        births = Math.round(
          ((cond.surplus || 'sell') === 'sell' ? Math.min(g.n, g.n0) : g.n) * 1.2 * g.h,
        );
      if (births > 0) {
        births = Math.min(births, 300 - g.n);
        g.n += births;
        if (sp.id === 'hen') {
          g.hatch = w;
          g.chicks = births;
        }
        if (sp.id === 'rabbit') (g.litters = g.litters || []).push([w, births]);
        g.born += births;
        if (sp.id !== 'hen' && sp.id !== 'rabbit') g.young += births;
        ev(
          w,
          'birth',
          // eslint-disable-next-line hard/max-len -- one whole message
          `${births} ${sp.id === 'sheep' ? 'lambs' : sp.id === 'hen' ? 'chicks' : sp.id === 'rabbit' ? 'kits' : sp.id === 'pig' ? 'piglets' : sp.au >= 1 ? 'calves' : 'kids'} born`,
          { fx: 'birth', sp: sp.id, n: births },
        );
      }
    });
    groups.forEach(g => {
      const sp: PastureAnimal = g.sp;
      if (g.lastBirth == null && !['sheep', 'goat', 'cow'].includes(sp.id)) return;
      if (!['sheep', 'goat', 'dairygoat', 'cow', 'dairycow', 'pig'].includes(sp.id)) return;
      const age: number = w - (g.lastBirth ?? -99);
      const wean: number =
        sp.id === 'pig' ? 8 : ptag(sp, 'dairy') ? (sp.au >= 1 ? 1 : 10) : sp.au >= 1 ? 26 : 16;
      if (age === wean) g.young = 0;
      if (age === wean && g.n > g.n0) {
        const sold: number = g.n - g.n0;
        g.n = g.n0;
        g.sold = (g.sold || 0) + sold;
        ev(
          w,
          'good',
          // eslint-disable-next-line hard/max-len -- one whole message
          `${sold} ${sp.id === 'sheep' ? 'lambs' : sp.id === 'pig' ? 'piglets' : sp.au >= 1 ? 'calves' : 'kids'} sold${sp.au >= 1 && ptag(sp, 'dairy') ? ' as week-old calves' : ' at weaning'}`,
          { fx: 'sold', sp: sp.id, n: sold },
        );
      }
    });
    groups.forEach(g => {
      const sp: PastureAnimal = g.sp;
      if (!ptag(sp, 'batch')) return;
      const len: number = sp.id === 'broiler' ? 8 : 20;
      if (w > 0 && w % len === 0) {
        const done: number = g.n;
        const kg: number = done * sp.prod!.meat! * len;
        g.batches = (g.batches || 0) + 1;
        if (done > 0)
          ev(
            w,
            'good',
            `${done} ${plural(sp.name, done)} finished (about ${Math.round(kg)} kg of meat); a new batch bought in`,
            { fx: 'sold', sp: sp.id, n: done },
          );
        g.n = g.n0;
      }
    });
    if ((cond.surplus || 'sell') === 'sell')
      groups.forEach(g => {
        const sp: PastureAnimal = g.sp; // cockerels go at 16 weeks, rabbits at 10
        if (sp.id === 'hen' && g.hatch != null && w - g.hatch === 16) {
          const k: number = Math.min(Math.floor((g.chicks || 0) / 2), Math.max(0, g.n - g.n0));
          if (k > 0) {
            g.n -= k;
            g.chicks! -= k;
            g.sold = (g.sold || 0) + k;
            ev(w, 'good', `${k} young cockerel${k > 1 ? 's' : ''} sold or eaten`, {
              fx: 'sold',
              sp: sp.id,
              n: k,
            });
          }
        }
        if (sp.id === 'rabbit' && g.litters && g.litters.length && w - g.litters[0][0] >= 10) {
          const k: number = Math.min(g.litters.shift()![1], Math.max(0, g.n - g.n0));
          if (k > 0) {
            g.n -= k;
            g.sold = (g.sold || 0) + k;
            ev(w, 'good', `${k} grown rabbits sold or eaten`, { fx: 'sold', sp: sp.id, n: k });
          }
        }
      });
    if (yw === 40 && (cond.surplus || 'sell') === 'sell') {
      groups.forEach(g => {
        if (g.sp.id === 'hen' && g.n > Math.round(g.n0 * 1.3)) {
          const sold: number = g.n - Math.round(g.n0 * 1.3);
          g.n -= sold;
          g.sold = (g.sold || 0) + sold;
          ev(w, 'good', `${sold} surplus young birds sold`, { fx: 'sold', sp: g.sp.id, n: sold });
        }
      });
    }
    const day: number = 0.78 + 0.24 * Math.sin((2 * Math.PI * (w - 3)) / 52);
    let eggs: number = 0,
      milk: number = 0,
      wool: number = 0,
      honey: number = 0,
      meat: number = 0;
    const eggsNow: Counts = {};
    const forage: number = 0.35 + 0.5 * cloverF! + (browse ? 0.15 : 0);
    groups.forEach(g => {
      const sp: PastureAnimal = g.sp;
      if (g.n <= 0 || !sp.prod) return;
      const f: number = g.h * (1 - hunger * 0.8) * (sp.prod.milk ? q : 1);
      if (sp.prod.eggs) {
        const chicks: number =
          sp.id === 'hen' && g.hatch != null && w - g.hatch < 20 ? Math.min(g.n, g.chicks || 0) : 0;
        const e: number = sp.prod.eggs * (g.n - chicks) * f * clamp(day, 0.2, 1);
        eggs += e;
        eggsNow[sp.id] = e;
      }
      if (sp.prod.milk) {
        const lc: number = lactCurve(w - g.lastBirth!);
        milk += sp.prod.milk * Math.min(g.n, g.n0) * f * lc;
        totals.potMilk += sp.prod.milk * g.n0 * lc;
      }
      if (sp.prod.wool) wool += sp.prod.wool * Math.max(0, g.n - g.young) * f;
      if (sp.prod.meat) meat += sp.prod.meat * g.n * f;
      if (sp.prod.honey && T > 14) honey += sp.prod.honey * g.n * g.h * forage;
    });
    {
      const taken: number = ((eggs * 0.2 * S.Ro) / 100) * (cond.shelter === 'barn' ? 0.7 : 1);
      const keep: number = eggs > 0 ? 1 - taken / eggs : 1;
      eggs -= taken;
      totals.ratEggs += taken;
      for (const id in eggsNow) totals.eggsBy[id] = (totals.eggsBy[id] || 0) + eggsNow[id] * keep;
    }
    totals.eggs += eggs;
    totals.milk += milk;
    totals.wool += wool;
    totals.honey += honey;
    totals.meat += meat;
    series.week.push(w);
    series.temp.push(T);
    series.tmin.push(Tmin);
    series.rain.push(rain);
    series.grass.push(farmG);
    series.paddocks.push(G.slice());
    series.occupied.push(cur);
    series.larvae.push(Lv[cur]);
    series.larvaeFarm.push(Lv.reduce((a, b) => a + b, 0) / NP);
    series.moisture.push(S.M);
    series.parasites.push(S.P);
    series.disease.push(S.D);
    series.efficacy.push(90 * (1 - S.R));
    series.growth.push(growthSum);
    series.quality.push(q);
    series.eggs.push(totals.eggs);
    series.milk.push(totals.milk);
    series.wool.push(totals.wool);
    series.honey.push(totals.honey);
    series.losses.push(totals.predLoss);
    series.attack.push(attackClass);
    series.util.push(totals.removed > 0 ? totals.eaten / totals.removed : UTIL[NP] || 0.6);
    series.moves.push(moves);
    series.meat.push(totals.meat);
    series.hay.push(totals.hay);
    series.grain.push(totals.grain);
    series.pet.push(totals.pet);
    series.hayMade.push(totals.hayMade);
    series.hayStore.push(hayStore);
    series.eggsBy.push({ ...totals.eggsBy });
    series.doses.push(totals.doses || 0);
    series.rodents.push(S.Ro);
    series.ratFeed.push(totals.ratFeed);
    series.caught.push(totals.caught);
    groups.forEach(g => {
      series.alive[g.sp.id].push(g.n);
      series.health[g.sp.id].push(g.n > 0 ? g.h : 0);
      series.bcs[g.sp.id].push(g.n > 0 ? g.bcs : 0);
      series.sold[g.sp.id].push(g.sold || 0);
      series.batches[g.sp.id].push(g.batches || 0);
      if (g.n === 0 && !g.gone) {
        g.gone = true;
        g.goneWeek = w;
        ev(w, 'death', `${g.sp.name}: none left`);
      }
    });
  }
  const n0: number = groups.reduce((s, g) => s + g.n0, 0);
  const pooled: number = n0 ? groups.reduce((s, g) => s + Math.min(g.n, g.n0), 0) / n0 : 1;
  const perSp: number = groups.length
                       ? groups.reduce((s, g) => s + Math.min(g.n, g.n0) / g.n0, 0) / groups.length
                       : 1;
  const survival: number = 0.5 * pooled + 0.5 * perSp;
  const extinct: string[] = groups.filter(g => g.n === 0).map(g => g.sp.name);
  const healthW: number =
    groups.reduce((s, g) => s + g.h * g.n, 0) /
    Math.max(
      1,
      groups.reduce((s, g) => s + g.n, 0),
    );
  const wn: number = weeks;
  const grazers: boolean = groups.some(g => g.sp.dm >= 1);
  const ownFeed: number = grazers ? totals.eaten / Math.max(1, totals.eaten + totals.hay) : 1;
  const pastureHealth: number =
    // land that feeds its stock mostly on bought hay is not in balance
    ((okWeeks.grass + okWeeks.fed + okWeeks.phase2) / (3 * wn)) * clamp(ownFeed / 0.6, 0, 1);
  const stability: number = (okWeeks.parasites + okWeeks.disease) / (2 * wn);
  const potential: Counts = { eggs: 0, milk: 0, wool: 0, honey: 0, meat: 0 };
  groups.forEach(g => {
    const p: Products = g.sp.prod || {};
    if (p.eggs) potential.eggs += p.eggs * g.n0 * wn * 0.78;
    if (p.meat) potential.meat += p.meat * g.n0 * wn * 0.9;
    if (p.wool) potential.wool += p.wool * g.n0 * wn;
    if (p.honey) potential.honey += p.honey * g.n0 * wn * 0.45;
  });
  potential.milk = Math.max(
    totals.potMilk * 0.9,
    groups.some(g => g.sp.prod && g.sp.prod.milk)
      ? groups.reduce(
        (s, g) => s + (g.sp.prod && g.sp.prod.milk ? g.sp.prod.milk * g.n0 * wn * 0.6 : 0),
        0,
      )
      : 0,
  ); // a herd that never calves is measured against what it could have given
  const prodKeys: string[] = Object.keys(potential).filter(k => potential[k] > 0);
  const output: number = prodKeys.length
                        ? prodKeys.reduce((s, k) => s + clamp(totals[k] / potential[k], 0, 1), 0) / prodKeys.length
                        : 1;
  const AU0: number = groups.reduce((s, g) => s + g.n0 * g.sp.au, 0);
  const vulnerable: boolean = groups.some(g => g.sp.vuln[1] >= 0.4 && g.n0 > 0);
  const anyGuard: boolean = groups.some(g => g.sp.guard && !g.sp.alarm && g.n0 > 0);
  const hasSmall: boolean = groups.some(g => ptag(g.sp, 'smallrum') && g.n0 > 0);
  const roles: Record<string, boolean> = {
    'Guardian for vulnerable stock': !vulnerable || cond.predators === 'low' || anyGuard,
    'Fencing suits the stock':
      cond.fence !== 'none' &&
      !(cond.fence === 'basic' && groups.some(g => ptag(g.sp, 'escapes') || ptag(g.sp, 'rooter'))),
    'Shelter and coop':
      cond.shelter !== 'none' &&
      !(cond.shelter === 'shed' && groups.some(g => g.sp.coop)) &&
      (NP === 1 ||
        layout === 'lane' ||
        !groups.some(g => g.sp.shelter || g.sp.heat <= 28 || g.sp.rainHater)),
    'Water reachable from every paddock':
      cond.water !== 'none' && (NP === 1 || layout !== 'corner'),
    'Stocking within capacity': AU0 / (A * CAPACITY[cond.climate]) <= 1.1,
    'Paddocks rested (rotation)':
      (NP > 1 && (NP - 1) * stay >= 21) || !groups.some(g => g.sp.dm >= 1),
    'Parasite cycle broken':
      !hasSmall ||
      (NP > 1 && (NP - 1) * stay >= 28) ||
      groups.some(
        g => (ptag(g.sp, 'cattle') || ptag(g.sp, 'equine')) && !ptag(g.sp, 'camelid') && g.n0 > 0,
      ),
    'Companionship met': groups.every(
      g =>
        g.n0 >= g.sp.social ||
        (ptag(g.sp, 'camelid') &&
          groups.filter(x => ptag(x.sp, 'camelid')).reduce((s, x) => s + x.n0, 0) >= 2) ||
        (g.sp.id === 'horse' && groups.some(x => x !== g && ptag(x.sp, 'equine'))),
    ),
    'Worming that keeps working': vet === 'targeted' || !hasSmall,
    'Feed kept from rats':
      !groups.some(
        g => GRAIN[g.sp.id] >= 0.02 && g.n0 > 0 && !ptag(g.sp, 'dog') && !ptag(g.sp, 'cat'),
      ) ||
      !openFeed ||
      groups.some(g => ptag(g.sp, 'rodentControl') && g.n0 > 0) ||
      ratCtl !== 'none',
    'Birthing matched to grass and shelter':
      BW === undefined
        ? !groups.some(g => ptag(g.sp, 'dairy') && g.n0 > 0)
        : !groups.some(
          g =>
            (['goat', 'dairygoat', 'cow', 'dairycow'].includes(g.sp.id) ||
                (g.sp.id === 'sheep' && groups.some(x => x.sp.id === 'ram'))) &&
              g.n0 > 0,
        ) ||
          cond.birthing === 'spring' ||
          (cond.birthing === 'winter' && cond.shelter === 'barn') ||
          (cond.birthing === 'autumn' && cond.climate !== 'cool'),
  };
  const roleScore: number = Object.values(roles).filter(Boolean).length / Object.keys(roles).length;
  const lostAll: number = groups.reduce((s, g) => s + Object.values(g.lost).reduce((a, b) => a + b, 0), 0);
  const lossFrac: number = clamp(
    lostAll / Math.max(1, n0 * Math.max(1, weeks / 52) + groups.reduce((s, g) => s + g.born, 0)),
    0,
    1,
  );
  const empty: boolean = !groups.length;
  let score: number = empty
                     ? 0
                     : Math.round(
                       100 *
                           (0.3 * survival + 0.3 * healthW + 0.28 * pastureHealth + 0.12 * output) *
                           (extinct.length ? 0.65 : 1) *
                           (1 - 0.6 * lossFrac),
                     );
  if (healthW < 0.6) score = Math.min(score, 59);
  else if (healthW < 0.75) score = Math.min(score, 74);
  return {
    mode: 'pasture',
    series,
    events,
    groups,
    metrics: {
      empty,
      extinct,
      survival,
      health: healthW,
      pastureHealth,
      stability,
      output,
      totals,
      potential,
      lossBy,
      lossFrac,
      roles,
      roleScore,
      score,
      weeks: wn,
      layout,
      end: { ...S, G: series.grass[series.grass.length - 1] },
      stockingRatio: AU0 / (A * CAPACITY[cond.climate]),
      paddocks: NP,
      stay,
      moves,
      avgRest: moves ? restSum / moves : 0,
      ownFeed,
      phase2Weeks: okWeeks.phase2,
      hayCuts,
      hayStore,
      K0,
      BW,
      bcs: Object.fromEntries(groups.map(g => [g.sp.id, g.bcs])),
      utilisation: totals.removed > 0 ? totals.eaten / totals.removed : 0,
    },
  };
}
