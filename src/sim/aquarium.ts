import type { AqAnimal, AqCond, AqGroup, AqPlant, AqResult, AqSeries, AqStand, ByOption, Counts, Fx, Rng, SimEvent } from './types';
import { AQ_A, AQ_P } from './lookup';
import { binom, clamp, has, mulberry32, plural, rangeGap } from './util';
import { freeAmmonia } from './water';

export const FILTER: Record<string, Record<string, number>> = {
  none: { cap: 0.06, aer: 0.0 },
  sponge: { cap: 0.14, aer: 0.12 },
  hob: { cap: 0.2, aer: 0.08 },
  canister: { cap: 0.3, aer: 0.05 },
};
export const FEED: ByOption = { sparse: 0.7, normal: 1, heavy: 1.6 };

// AQUARIUM
export const ROOM_C: number = 21; // room temperature, also used for the heating bill
export function simulateAquarium(cond: AqCond, stock: Counts, plants: Counts, weeks: number, seed: number): AqResult {
  const rng: Rng = mulberry32(seed || 1);
  const V: number = cond.volume,
    T0: number = cond.temp,
    f0: Record<string, number> = FILTER[cond.filter],
    feedF0: number = FEED[cond.feed];
  const sc: string = cond.scenario || 'none',
    treat: string = cond.tapTreat || 'conditioner',
    tapNO3: number = cond.tapNO3 == null ? 0 : cond.tapNO3;
  let Tcur: number = T0;
  const days: number = weeks * 7;
  const groups: AqGroup[] = Object.entries(stock)
                                  .filter(([id, n]) => n > 0 && AQ_A[id])
                                  .map(([id, n]) => ({
                                    sp: AQ_A[id],
                                    n,
                                    n0: n,
                                    h: 0.9,
                                    size: AQ_A[id].cm * 0.4,
                                    top: '',
                                    deaths: {},
                                    eaten: 0,
                                    born: 0,
                                    stress: 0,
                                  }));
  const stands: AqStand[] = Object.entries(plants)
                                  .filter(([id, n]) => n > 0 && AQ_P[id])
                                  .map(([id, n]) => ({ sp: AQ_P[id], count: n, B: 0.25 }));
  const capUnits: number = V * f0.cap;
  const bioloadOf = (g: AqGroup): number => g.n * g.sp.bl * Math.pow(g.size / g.sp.cm, 1.5);
  const TB0: number = groups.reduce((s, g) => s + bioloadOf(g), 0) * feedF0;
  const KH0: number = cond.kh == null ? 4 : cond.kh;
  const irng: Rng = mulberry32((seed || 1) + 313);
  const S: Record<string, number> = {
    nh3: 0,
    no2: 0,
    no3: 5,
    bactA: cond.cycled ? Math.max(TB0 * 1.2, 0.5) : 0.05,
    bactB: cond.cycled ? Math.max(TB0 * 1.2, 0.5) : 0.03,
    algae: cond.cycled ? 6 : 2,
    o2: 95,
    ph: cond.ph,
    dis: 3,
    kh: KH0,
    acid: 0,
    ich: 0,
    imm: 0,
  };
  // ich arrives on roughly a third of unquarantined shop batches; quarantine catches it outside the display
  const ichCarried: boolean =
    groups.some(g => !has(g.sp, 'invert')) && (cond.ichSeed ? true : irng() < 0.35);
  let ichSeen: boolean = false,
    ichCleared: boolean = false,
    appetiteRef: number = 0,
    fedSum: number = 0,
    eatenSum: number = 0;
  const K: number = Math.max(capUnits * 2, 0.6);
  const NO2_PER_NH3: number = 2.7,
    NO3_PER_NO2: number = 1.35,
    NO3_PER_NH3: number = 3.65; // molecular weights: NH3 17, NO2 46, NO3 62
  const series: AqSeries = {
    day: [],
    nh3: [],
    fnh3: [],
    no2: [],
    no3: [],
    o2: [],
    algae: [],
    ph: [],
    bact: [],
    disease: [],
    kh: [],
    ich: [],
    eaten: [],
    temp: [],
    feed: [],
    pop: {},
    health: {},
    plantB: {},
  };
  groups.forEach(g => {
    series.pop[g.sp.id] = [];
    series.health[g.sp.id] = [];
  });
  stands.forEach(s => {
    series.plantB[s.sp.id] = [];
  });
  const events: SimEvent[] = [];
  const ev = (d: number, type: string, text: string, fx?: Fx): number =>
    events.push({ week: Math.floor(d / 7) + 1, day: d, type, text, fx });
  if (ichCarried && cond.quarantine !== false)
    ev(
      0,
      'good',
      'Quarantine tank caught ich on the new fish; they were treated before joining the display',
    );
  const flags: Record<string, boolean> = {
    amm: false,
    nit: false,
    no3a: false,
    no3b: false,
    algae: false,
    cycled: cond.cycled,
    phcrash: false,
    o2: false,
  };
  const okDays: Counts = { amm: 0, nit: 0, no3: 0, o2: 0, algae: 0, disease: 0 };
  let outbreakDay: number = -99;
  const weekly: Record<string, Counts> = { deaths: {}, eaten: {}, born: {} };
  const flushWeekly = (d: number): void => {
    for (const [id, n] of Object.entries(weekly.deaths))
      if (n > 0)
        ev(
          d,
          'death',
          `${n} ${plural(AQ_A[id].name, n)} died (${groups.find(g => g.sp.id === id)!.top || 'stress'})`,
          { fx: 'die', sp: id, n },
        );
    for (const [k, n] of Object.entries(weekly.eaten))
      if (n > 0) {
        const [pr, py] = k.split('>');
        ev(d, 'eaten', `${AQ_A[pr].name} ate ${n} ${plural(AQ_A[py].name, n)}`, {
          fx: 'eat',
          pred: pr,
          sp: py,
          n,
        });
      }
    for (const [id, n] of Object.entries(weekly.born))
      if (n > 0) ev(d, 'birth', `${n} ${AQ_A[id].name} young survived`, { fx: 'birth', sp: id, n });
    weekly.deaths = {};
    weekly.eaten = {};
    weekly.born = {};
  };
  for (let d: number = 0; d <= days; d++) {
    // the bad week: power, heat, holidays, accidents
    const powerOff: boolean = sc === 'powercut' && d >= 42 && d < 45,
      away: boolean = (sc === 'holiday' || sc === 'holidayfast') && d >= 63 && d < 77,
      hot: boolean = sc === 'heatwave' && d >= 70 && d < 80;
    const room: number = hot ? 31 : ROOM_C;
    const Tset: number = powerOff ? Math.min(T0, room) : hot ? Math.max(T0, room - 1) : T0;
    Tcur += (Tset - Tcur) * (powerOff ? 0.35 : hot ? 0.4 : 0.6);
    const T: number = Tcur;
    const tempQ: number = Math.pow(1.07, T - 25);
    const f: Record<string, number> = powerOff ? { cap: f0.cap, aer: 0 } : f0;
    const feedF: number = away ? (sc === 'holiday' ? feedF0 * 3 : 0) : feedF0;
    if (powerOff) {
      S.bactA *= 0.85;
      S.bactB *= 0.85;
      if (d === 42)
        ev(
          d,
          'bad',
          'Power cut: no filter flow, no heater. The tank drifts toward room temperature and the filter bacteria start to starve of oxygen',
          { fx: 'power' },
        );
    }
    if (sc === 'powercut' && d === 45) {
      S.nh3 += (S.bactA * 0.05) / V + 0.15;
      ev(d, 'warn', 'Power back: the stagnant filter flushes a slug of dirty water into the tank');
    }
    if (sc === 'rinsed' && d === 56) {
      S.bactA *= 0.12;
      S.bactB *= 0.12;
      ev(
        d,
        'bad',
        'Filter media rinsed under the tap: the chlorine killed most of the bacteria. A mini-cycle starts',
      );
    }
    if (sc === 'deadfish' && d >= 35 && d < 38) {
      const big: AqGroup = groups
        .filter(g => g.n > 0 && !has(g.sp, 'invert'))
        .sort((a, b) => b.sp.cm - a.sp.cm)[0];
      if (big) {
        S.nh3 += (big.sp.bl * Math.pow(big.size / big.sp.cm, 1.5) * 25) / V;
        if (d === 35)
          ev(
            d,
            'bad',
            `A ${big.sp.name.toLowerCase()} died behind the rocks and rotted for three days before anyone noticed`,
            { fx: 'stress' },
          );
      }
    }
    if (sc === 'holiday' && d === 63)
      ev(
        d,
        'warn',
        'Away for two weeks: the neighbour feeds three times what you would, and nobody changes the water',
      );
    if (sc === 'holidayfast' && d === 63)
      ev(
        d,
        'info',
        'Away for two weeks with no feeding: healthy adult fish manage fine on what they can graze',
      );
    if (hot && d === 70)
      ev(
        d,
        'warn',
        'Heatwave: the room hits 31 °C and the tank follows. Warm water holds less oxygen',
      );
    // growth
    groups.forEach(g => {
      g.size = g.sp.cm * (0.4 + 0.6 * (1 - Math.exp(-d / g.sp.tau)));
    });
    const appetite: number = groups.reduce((s, g) => s + bioloadOf(g), 0);
    appetiteRef = Math.max(appetite, appetiteRef * 0.93); // keepers take a couple of weeks to cut the pinch back after fish die
    const feedIn: number = feedF * appetiteRef,
      eaten: number = Math.min(feedIn, appetite * 1.05),
      uneaten: number = feedIn - eaten;
    fedSum += feedIn;
    eatenSum += eaten;
    const TB: number = (eaten + uneaten * 1.4) * tempQ; // uneaten food rots to ammonia without any of it going into fish
    const plantMass: number = stands.reduce((s, st) => s + st.count * st.B, 0);
    const plantUptakeCap: number =
      (stands.reduce((s, st) => s + st.count * st.B * st.sp.uptake, 0) * 6) / V; // mg/L/day
    const shade: number = clamp(
      stands.reduce((s, st) => s + (st.sp.shade || 0) * st.B * st.count * 0.5, 0),
      0,
      0.75,
    );
    const cover: number = clamp(
      stands.reduce((s, st) => s + st.sp.cover * st.B * st.count * 0.15, 0),
      0,
      1,
    );
    // ammonia in
    S.nh3 += (TB * 1.0) / V;
    // plant uptake (ammonia first)
    let u: number = plantUptakeCap;
    const ua: number = Math.min(S.nh3 * 0.3, u * 0.5);
    S.nh3 -= ua;
    u -= ua;
    const un: number = Math.min(S.no3, u * NO3_PER_NH3);
    S.no3 -= un;
    // bacteria A
    const phBact: number = S.ph < 6.2 ? 0.3 : 1;
    const fnPre: number = freeAmmonia(S.nh3, S.ph, T);
    const procA: number = (S.bactA * 1.1 * tempQ * phBact) / V;
    const uA: number = S.nh3 / (S.nh3 + 0.08),
      ra: number = Math.min(S.nh3, procA * uA);
    S.nh3 -= ra;
    S.no2 += ra * NO2_PER_NH3;
    // bacteria live on what they process: they grow while more than 40% busy and starve back when
    // less, so a filter carries a modest reserve and no more
    const colony = (busy: number, rate: number): number =>
      busy > 0.4 ? (rate * (busy - 0.4)) / 0.6 : (0.06 * (busy - 0.4)) / 0.4;
    S.bactA += S.bactA * colony(uA, 0.46) * tempQ * phBact * (uA > 0.4 ? 1 - S.bactA / K : 1);
    S.bactA = Math.max(S.bactA, 0.02);
    const procB: number = (S.bactB * 1.1 * tempQ * phBact) / V;
    const uB: number = S.no2 / (S.no2 + 0.12),
      rb: number = Math.min(S.no2, procB * NO2_PER_NH3 * uB);
    S.no2 -= rb;
    S.no3 += rb * NO3_PER_NO2;
    S.bactB +=
      S.bactB *
      colony(uB, 0.36) *
      (uB > 0.4 ? (1 - S.bactB / K) / (1 + fnPre / 0.15) : 1) *
      tempQ *
      phBact;
    S.bactB = Math.max(S.bactB, 0.02); // free ammonia holds back the nitrite-eaters
    if (
      !flags.cycled &&
      S.bactA > TB &&
      S.bactB > TB * 0.9 &&
      d > 7 &&
      !(sc === 'rinsed' && d > 56)
    ) {
      flags.cycled = true;
      ev(d, 'info', 'Nitrogen cycle established: bacteria now keep pace with the waste');
    }
    // pH drift from nitrification in soft water, restored by water changes
    const khUse: number = ra * 0.33;
    if (S.kh > khUse) S.kh -= khUse;
    else {
      S.acid += khUse - S.kh;
      S.kh = 0;
    }
    const pHeq: number = cond.ph + Math.log10((S.kh + 0.15) / (KH0 + 0.15)) - S.acid * 0.8;
    S.ph += (clamp(pHeq, 4.5, 9.5) - S.ph) * 0.25;
    if (S.ph < 6.2 && cond.ph >= 6.5 && !flags.phcrash) {
      flags.phcrash = true;
      ev(
        d,
        'bad',
        `pH crashed to ${S.ph.toFixed(1)}: KH is ${S.kh.toFixed(1)} °dKH, so nothing is left to soak up the acid nitrification makes`,
        { fx: 'stress' },
      );
    }
    if (S.kh < 1 && KH0 >= 2 && !flags.khlow) {
      flags.khlow = true;
      ev(d, 'warn', `KH down to ${S.kh.toFixed(1)} °dKH: the pH buffer is nearly used up`);
    }
    // algae
    const lightF: number = cond.light / 8;
    const nut: number = S.no3 + S.nh3 * 10 + 1 + (uneaten / V) * 40;
    const nutF: number = nut / (nut + 10); // rotting food also releases phosphate
    const comp: number = clamp(
      stands.reduce((s, st) => s + st.count * st.B * st.sp.uptake * 0.06, 0),
      0,
      0.7,
    );
    let graz: number = 0;
    groups.forEach(g => {
      const gr: number = has(g.sp, 'algaeStrong')
                        ? 1
                        : has(g.sp, 'algae')
                        ? 0.5
                        : has(g.sp, 'herbivore')
                        ? 0.25
                        : 0;
      graz += g.n * gr * 0.3 * (has(g.sp, 'invert') ? 0.4 : 1);
    });
    S.algae +=
      S.algae * 0.085 * lightF * (1 - shade) * nutF * (1 - comp) * (1 - S.algae / 100) -
      Math.min(graz, Math.max(S.algae - 1, 0)) * 0.25 -
      0.012 * S.algae;
    S.algae = clamp(S.algae, 0.5, 100);
    S.no3 = Math.max(0, S.no3 - S.algae * 0.003);
    if (S.algae > 45 && !flags.algae) {
      flags.algae = true;
      ev(d, 'bad', 'Algae bloom: light and nutrients are outrunning the plants');
    }
    // oxygen
    const capT: number = 1 - (T - 20) * 0.013;
    const cons: number = (TB / (V * 0.2)) * 0.22;
    const plantO2: number = plantMass * 0.012 * lightF * (1 - shade);
    S.o2 = clamp(
      100 * capT - 100 * cons + 100 * f.aer + 100 * plantO2 + (cond.airstone && !powerOff ? 12 : 0),
      25,
      110,
    );
    if (S.o2 < 70 && !flags.o2) {
      flags.o2 = true;
      ev(
        d,
        'bad',
        `Oxygen down to ${Math.round(S.o2)}%: too much metabolism for this much warm water`,
        { fx: 'gasp' },
      );
    }
    // water change
    S.gill = Math.max(0, (S.gill || 0) * (treat === 'chloramine' ? 0.8 : 0.45)); // chlorine gasses off within a day; chloramine lingers
    if (cond.wc > 0 && d % 7 === 6 && !away) {
      const k: number = 1 - cond.wc / 100;
      S.nh3 *= k;
      S.no2 *= k;
      S.no3 = S.no3 * k + tapNO3 * (1 - k);
      S.kh += (KH0 - S.kh) * (cond.wc / 100);
      S.acid *= k;
      if (treat !== 'conditioner') {
        const hit: number = (cond.wc / 100) * (treat === 'chloramine' ? 0.9 : 0.45);
        S.bactA *= 1 - hit * 0.6;
        S.bactB *= 1 - hit * 0.6;
        S.gill = hit;
        if (treat === 'chloramine') S.nh3 += (cond.wc / 100) * 0.4;
        if (!flags.chlor) {
          flags.chlor = true;
          ev(
            d,
            'bad',
            `Untreated tap water: ${treat} burns the fish gills and kills filter bacteria at every water change`,
            { fx: 'stress' },
          );
        }
      }
    }
    const fnh3: number = freeAmmonia(S.nh3, S.ph, T);
    if (S.nh3 > 0.5 && !flags.amm) {
      flags.amm = true;
      ev(
        d,
        'bad',
        `Ammonia climbing past 0.5 mg/L (${(fnh3 * 1000).toFixed(0)} µg/L of it toxic at pH ${S.ph.toFixed(1)})`,
        { fx: 'gasp' },
      );
    }
    if (S.no2 > 0.5 && !flags.nit) {
      flags.nit = true;
      ev(
        d,
        'bad',
        'Nitrite spike: the first bacteria are working, the second group has not caught up',
      );
    }
    if (S.no3 > 40 && !flags.no3a) {
      flags.no3a = true;
      ev(d, 'warn', 'Nitrate above 40 mg/L: time for bigger water changes or more plants');
    }
    if (S.no3 > 100 && !flags.no3b) {
      flags.no3b = true;
      ev(d, 'bad', 'Nitrate above 100 mg/L');
    }
    if (fnh3 < 0.01) okDays.amm++;
    if (S.no2 < 0.25) okDays.nit++;
    if (S.no3 < 50) okDays.no3++;
    if (S.o2 > 75) okDays.o2++;
    if (S.algae < 40) okDays.algae++;
    // plants
    const needH: ByOption = { low: 4, med: 7, high: 10 };
    stands.forEach(st => {
      const sp: AqPlant = st.sp;
      const eff: number = cond.light * (sp.floating ? 1 : 1 - shade);
      const L: number = clamp(eff / needH[sp.light], 0, 1.3);
      const N: number = Math.max(0.2, (S.no3 + S.nh3 * 8) / (S.no3 + S.nh3 * 8 + 4));
      const C: number = cond.co2 ? (cond.airstone ? 0.8 : 1) : 1 - sp.co2 * 0.75;
      const Tf: number = rangeGap(sp.temp, T) > 0 ? -0.5 : 1;
      const Gf: number = rangeGap(sp.gh, cond.gh) > 3 ? 0.6 : 1;
      let dB: number = sp.rate * 0.03 * st.B * (1 - st.B) * L * N * C * Gf * Tf;
      if (L < 0.5) dB -= 0.01 * st.B * (0.5 - L) * 2;
      if (C < 0.5) dB -= 0.006 * st.B;
      let herb: number = 0,
        dig: number = 0;
      groups.forEach(g => {
        if (has(g.sp, 'herbivore') && sp.tough < 0.5) herb += g.n * (g.size / g.sp.cm);
        if (has(g.sp, 'digger') && sp.tough < 0.7 && !sp.floating) dig += g.n;
      });
      dB -= ((0.012 * herb * (1 - sp.tough)) / Math.max(1, st.count * 0.5)) * st.B;
      dB -= (0.002 * dig * st.B) / Math.sqrt(st.count);
      st.B = clamp(st.B + dB, 0.02, 1);
    });
    // stresses & aggression
    const ratio: number = TB / Math.max(capUnits, 0.5);
    const tankLen: number = 10 * Math.cbrt(V) * 1.7;
    groups.forEach(g => {
      const sp: AqAnimal = g.sp;
      const st: Counts = {};
      st.ammonia =
        clamp((fnh3 - 0.005) / 0.05, 0, 1) *
        (has(sp, 'sensitive') ? 1.3 : 1) *
        (has(sp, 'invert') ? 1.4 : 1);
      st.nitrite = clamp((S.no2 - 0.4) / 3.2, 0, 1.2) * (has(sp, 'sensitive') ? 1.3 : 1);
      st.nitrate =
        clamp((S.no3 - 40) / 150, 0, 0.6) * (has(sp, 'sensitive') || has(sp, 'invert') ? 1.5 : 1);
      st.temperature = clamp(rangeGap(sp.temp, T) * 0.12, 0, 0.8);
      st.pH =
        clamp(rangeGap(sp.ph, S.ph) * 0.2, 0, 0.6) + (has(sp, 'snail') && cond.gh < 6 ? 0.2 : 0);
      st.hardness = clamp(rangeGap(sp.gh, cond.gh) * 0.03, 0, 0.3);
      st.oxygen = clamp((75 - S.o2) / 35, 0, 1) * (has(sp, 'invert') ? 0.6 : 1);
      st.loneliness = g.n < sp.school ? 0.12 + 0.2 * (1 - g.n / sp.school) : 0;
      st.space =
        (V < sp.minL ? clamp(((sp.minL - V) / sp.minL) * 0.6, 0, 0.5) : 0) +
        (g.size > tankLen / 4 ? 0.3 : 0);
      st.crowding =
        ratio > 1 ? clamp((ratio - 1) * 0.25, 0, 0.5) * (has(sp, 'invert') ? 0.4 : 1) : 0;
      st.hunger =
        (cond.feed === 'sparse' && !has(sp, 'algae') && !has(sp, 'algaeStrong') ? 0.04 : 0) +
        (has(sp, 'needsalgae') && S.algae < 5 && cond.feed !== 'heavy' ? 0.3 : 0);
      st.exposure = has(sp, 'sensitive') && cover < 0.3 ? 0.06 : 0;
      st.disease =
        (S.dis / 100) * (has(sp, 'sensitive') ? 0.45 : 0.3) * (has(sp, 'invert') ? 0.5 : 1);
      st[treat === 'chloramine' ? 'chloramine' : 'chlorine'] =
        (S.gill || 0) * (has(sp, 'invert') || has(sp, 'sensitive') ? 7 : 4.5);
      st.ich = has(sp, 'invert')
              ? 0
              : (S.ich / 100) * (has(sp, 'sensitive') || has(sp, 'scaleless') ? 0.9 : 0.6);
      let agg: number = 0;
      if (has(sp, 'territorial') && g.n > 1) agg += 0.6;
      if (has(sp, 'onemale') && g.n > 1) agg += 0.3;
      if (has(sp, 'bottomTerritorial') && g.n > 1) agg += 0.5;
      if (has(sp, 'aggressive') && g.n > 1 && sp.school <= 1) agg += 0.15;
      if (has(sp, 'needsflow') && (cond.filter === 'none' || cond.filter === 'sponge')) agg += 0.2;
      if (sp.id === 'gourami' && g.n > 1) agg += 0.15;
      if (has(sp, 'mbuna')) {
        if (g.n < 6) agg += 0.25;
        if (V < 200) agg += 0.2;
      }
      groups.forEach(o => {
        if (o === g || o.n <= 0) return;
        const os: AqAnimal = o.sp;
        const nips: boolean = has(os, 'nipper') || (has(os, 'turnsNipper') && o.size > 8);
        if (nips && (has(sp, 'longfin') || has(sp, 'slow') || has(sp, 'gilled')))
          agg += 0.35 * (o.n >= os.school ? 0.6 : 1);
        if (
          has(os, 'aggressive') &&
          !has(sp, 'aggressive') &&
          !has(sp, 'mbuna') &&
          sp.cm < os.cm * 1.3
        )
          agg += 0.3;
        if (
          has(os, 'bottomTerritorial') &&
          os.id !== sp.id &&
          (has(sp, 'bottom') || has(sp, 'bottomTerritorial'))
        )
          agg += 0.25;
        if (has(os, 'clawed') && (has(sp, 'bottom') || has(sp, 'slow')) && !has(sp, 'invert'))
          agg += 0.3;
        if (has(sp, 'gilled') && (has(os, 'active') || has(os, 'nipper'))) agg += 0.2;
        if (has(sp, 'slowfeeder') && !has(os, 'bottom') && !has(os, 'invert') && os.cm >= 4)
          agg += 0.12;
        if (has(os, 'territorial') && has(sp, 'longfin') && !has(sp, 'territorial')) agg += 0.3;
        if (has(os, 'anabantoid') && has(sp, 'anabantoid')) agg += 0.3;
        if (has(os, 'active') && has(sp, 'slow')) agg += 0.12;
        if (has(os, 'mbuna') && !has(sp, 'mbuna')) agg += 0.45;
        if (has(os, 'bigpredator') && !has(sp, 'bigpredator') && sp.cm > o.size * 0.45) agg += 0.3;
      });
      st.aggression = clamp(agg, 0, 1);
      const total: number = Math.min(
        1.5,
        Object.values(st).reduce((a, b) => a + b, 0),
      );
      g.stress = total;
      g.stressMap = st;
      let top: string = '',
        tv: number = 0.05;
      for (const [k, v] of Object.entries(st))
        if (v > tv) {
          tv = v;
          top = k;
        }
      g.top = top;
      g.h = clamp(g.h + 0.04 * (1 - g.h) - 0.05 * total, 0, 1);
      let p: number = g.h < 0.45 ? Math.pow((0.45 - g.h) / 0.45, 2) * 0.15 : 0;
      if (fnh3 > 0.3 || S.no2 > 10) p += 0.1;
      if (S.dis > 50 && !has(sp, 'invert'))
        p += ((0.007 * (S.dis - 50)) / 50) * (has(sp, 'sensitive') ? 1.6 : 1);
      if (S.ich > 40 && !has(sp, 'invert'))
        p += ((0.012 * (S.ich - 40)) / 60) * (has(sp, 'sensitive') ? 1.5 : 1);
      const dead: number = binom(g.n, p, rng);
      if (dead > 0) {
        S.nh3 += (dead * sp.bl * Math.pow(g.size / sp.cm, 1.5) * 5) / V;
        g.n -= dead;
        weekly.deaths[sp.id] = (weekly.deaths[sp.id] || 0) + dead;
        g.deaths[top || 'stress'] = (g.deaths[top || 'stress'] || 0) + dead;
      }
    });
    // disease: stressed fish shed and catch parasites and bacteria; stable, lightly stocked tanks shake them off
    {
      const nAll: number = groups.reduce((s, g) => s + (has(g.sp, 'invert') ? 0 : g.n), 0);
      const meanStress: number = nAll
                                ? groups.reduce(
                                  (s, g) =>
                                    s +
                                      (has(g.sp, 'invert')
                                        ? 0
                                        : g.n * Math.min(g.stress - ((g.stressMap && g.stressMap.disease) || 0), 1.2)),
                                  0,
                                ) / nAll
                                : 0;
      const dense: number = TB / Math.max(capUnits, 0.5);
      const grow: number =
        0.06 * clamp(meanStress / 0.5, 0, 2.2) * (T > 24 ? 1.1 : 0.9) * (dense > 1 ? 1.2 : 1);
      const heal: number = 0.07 * clamp(1 - meanStress / 0.45, 0, 1) * (cond.wc >= 20 ? 1.2 : 0.8);
      S.dis += S.dis * (grow - heal) * (1 - S.dis / 100) + 0.4 * meanStress;
      if (cond.wc > 0 && d % 7 === 6) S.dis *= 0.9;
      S.dis = clamp(nAll ? S.dis : 2, 2, 100);
      if (S.dis > 50 && d - outbreakDay > 60) {
        outbreakDay = d;
        ev(d, 'bad', 'Disease outbreak: fin rot, fungus and clamped fins on the stressed fish', {
          fx: 'stress',
        });
      }
      if (S.dis < 40 && S.ich < 30) okDays.disease++;
      // ich: one life cycle (on the fish, cyst on the glass, free swimmers) takes about a week at 25
      // °C, three weeks at 15 °C; above ~30 °C the free swimmers die
      if (d === 4 && ichCarried && cond.quarantine === false && nAll > 0) S.ich = 2;
      if (S.ich > 0) {
        const cyc: number = clamp(7 * Math.pow(1.12, 25 - T), 3, 45);
        const g: number = T >= 30 ? -0.3 : (Math.log(25) / cyc) * (0.6 + clamp(meanStress, 0, 1)) - S.imm;
        S.ich += S.ich * g * (1 - S.ich / 100);
        if (cond.wc > 0 && d % 7 === 6) S.ich *= 1 - (cond.wc / 100) * 0.3;
        S.imm = Math.min(0.6, S.imm + S.ich * 0.00025);
        S.ich = nAll ? clamp(S.ich, 0, 100) : 0;
        if (S.ich > 8 && !ichSeen) {
          ichSeen = true;
          ev(
            d,
            'bad',
            `Ich: white spots on the fish, brought in on the new arrivals (one cycle takes about ${Math.round(cyc)} days at ${T} °C)`,
            { fx: 'ich' },
          );
        }
        if (S.ich < 0.3) {
          S.ich = 0;
          if (ichSeen && !ichCleared) {
            ichCleared = true;
            ev(d, 'good', 'Ich has burned out: the survivors have some immunity now');
          }
        }
      }
    }
    // predation
    groups.forEach(pr => {
      if (pr.n <= 0) return;
      const ps: AqAnimal = pr.sp;
      groups.forEach(py => {
        if (py === pr || py.n <= 0) return;
        const qs: AqAnimal = py.sp;
        let rate: number = 0;
        if (has(qs, 'shrimp')) {
          const big: boolean = has(qs, 'bigshrimp');
          if (
            has(ps, 'shrimpeater') ||
            has(ps, 'predator') ||
            has(ps, 'bigpredator') ||
            has(ps, 'clawed') ||
            has(ps, 'eatsSnails') ||
            (!has(ps, 'bottom') &&
              !has(ps, 'invert') &&
              !has(ps, 'algae') &&
              pr.size >= (big ? 11 : 5.5))
          )
            rate = 0.006 * pr.n * (has(ps, 'predator') || has(ps, 'bigpredator') ? 1.5 : 1);
        } else if (has(qs, 'snail')) {
          if (has(ps, 'eatsSnails') && ps.id !== qs.id)
            rate = (has(ps, 'invert') ? 0.004 : 0.012) * pr.n;
          else if (has(ps, 'bigpredator') || has(ps, 'mbuna') || has(ps, 'clawed'))
            rate = 0.004 * pr.n;
        } else if (has(ps, 'bigpredator')) {
          if (qs.cm < pr.size * 0.45) rate = 0.012 * pr.n;
        } else if (has(ps, 'predator')) {
          if (qs.cm <= 4.5 && pr.size >= 2.4 * qs.cm) rate = 0.005 * pr.n * (pr.size / qs.cm / 3);
        }
        if (rate > 0) {
          const k: number = binom(py.n, Math.min(0.5, rate), rng);
          if (k > 0) {
            py.n -= k;
            py.eaten += k;
            const key: string = ps.id + '>' + qs.id;
            weekly.eaten[key] = (weekly.eaten[key] || 0) + k;
          }
        }
      });
    });
    // breeding
    groups.forEach(g => {
      const sp: AqAnimal = g.sp;
      if (g.n < 2 || g.h < 0.6 || rangeGap(sp.temp, T) > 0) return;
      let births: number = 0;
      const hunters: boolean = groups.some(
        o =>
          o !== g &&
          o.n > 0 &&
          !has(o.sp, 'invert') &&
          !has(o.sp, 'bottom') &&
          !has(o.sp, 'algae') &&
          o.size >= 3,
      );
      if (has(sp, 'livebearer') && d % 28 === 27) {
        let surv: number = (hunters ? 0.08 : 0.45) + cover * 0.15;
        if (ratio > 2) surv *= 0.3;
        births = binom(Math.round(g.n * 0.5 * 10), surv * 0.5, rng);
      }
      if (sp.id === 'cherry' && d % 21 === 20 && g.n >= 4) {
        let surv: number = (hunters ? 0.12 : 0.6) + cover * 0.2;
        if (ratio > 1.5) surv *= 0.3;
        births = binom(Math.round(g.n * 0.5), clamp(surv, 0, 1), rng);
      }
      if (sp.id === 'bladder' && d % 14 === 13) {
        births = binom(g.n, clamp(0.35 * feedF - 0.1 + S.algae / 400, 0, 0.8), rng);
      }
      if (births > 0) {
        births = Math.min(births, 400 - g.n);
        g.n += births;
        g.born += births;
        weekly.born[sp.id] = (weekly.born[sp.id] || 0) + births;
      }
    });
    if (d % 7 === 6) flushWeekly(d);
    groups.forEach(g => {
      if (g.n === 0 && !g.gone) {
        g.gone = true;
        ev(d, 'death', `${g.sp.name}: none left`);
      }
    });
    // record
    series.day.push(d);
    series.nh3.push(S.nh3);
    series.fnh3.push(fnh3);
    series.no2.push(S.no2);
    series.no3.push(S.no3);
    series.o2.push(S.o2);
    series.algae.push(S.algae);
    series.ph.push(S.ph);
    series.bact.push(S.bactA);
    series.disease.push(S.dis);
    series.kh.push(S.kh);
    series.temp.push(T);
    series.feed.push(feedIn);
    series.ich.push(S.ich);
    series.eaten.push(feedIn > 0 ? eaten / feedIn : 1);
    groups.forEach(g => {
      series.pop[g.sp.id].push(g.n);
      series.health[g.sp.id].push(g.h);
    });
    stands.forEach(st => series.plantB[st.sp.id].push(st.B));
  }
  flushWeekly(days);
  events.sort((a, b) => a.day! - b.day!);
  // metrics
  const n0: number = groups.reduce((s, g) => s + g.n0, 0);
  const pooled: number = n0 ? groups.reduce((s, g) => s + Math.min(g.n, g.n0), 0) / n0 : 1;
  const perSp: number = groups.length
                       ? groups.reduce((s, g) => s + Math.min(g.n, g.n0) / g.n0, 0) / groups.length
                       : 1;
  const survival: number = 0.5 * pooled + 0.5 * perSp;
  const extinct: string[] = groups.filter(g => g.n === 0).map(g => g.sp.name);
  const meanOf = (a: number[]): number => a.reduce((x: number, y: number) => x + y, 0) / a.length;
  // over the whole run, so a bad month is not forgotten by the end
  const healthW: number = groups.length ? meanOf(groups.map(g => meanOf(series.health[g.sp.id]))) : 0;
  const dn: number = days + 1;
  const stability: number =
    (okDays.amm + okDays.nit + okDays.no3 + okDays.o2 + okDays.algae + okDays.disease) / (6 * dn);
  const roles: Record<string, boolean> = {
    'Nitrate sink (fast plants)': stands.reduce((s, st) => s + st.count * st.sp.uptake, 0) >= 2,
    'Algae grazer': groups.some(g => (has(g.sp, 'algae') || has(g.sp, 'algaeStrong')) && g.n > 0),
    'Clean-up crew': groups.some(g => (has(g.sp, 'bottom') || has(g.sp, 'invert')) && g.n > 0),
    Filtration: cond.filter !== 'none',
    'Regular water changes': cond.wc >= 15,
    'Stocking within filter capacity': TB0 / Math.max(capUnits, 0.5) <= 1,
    'KH buffer for the pH': KH0 >= 3 || cond.wc >= 30 || !groups.length,
    'Quarantine for new fish': cond.quarantine !== false || !groups.some(g => !has(g.sp, 'invert')),
    'Tap water treated': treat === 'conditioner',
  };
  const roleScore: number = Object.values(roles).filter(Boolean).length / Object.keys(roles).length;
  const thriving: number = groups.length
                          ? groups.filter(g => g.n > 0 && g.h > 0.7).length / groups.length
                          : 1;
  const empty: boolean = !groups.length;
  const score: number = empty
                       ? 0
                       : Math.round(
                         100 *
                             (0.35 * survival + 0.25 * healthW + 0.1 * thriving + 0.3 * stability) *
                             (extinct.length ? 0.65 : 1),
                       );
  return {
    mode: 'aquarium',
    series,
    events,
    groups,
    stands,
    metrics: {
      empty,
      extinct,
      survival,
      health: healthW,
      stability,
      roles,
      roleScore,
      thriving,
      score,
      okDays,
      days: dn,
      peak: {
        nh3: Math.max(...series.nh3),
        no2: Math.max(...series.no2),
        no3: Math.max(...series.no3),
        algae: Math.max(...series.algae),
        disease: Math.max(...series.disease),
        ich: Math.max(...series.ich),
        ph: Math.min(...series.ph),
      },
      end: {
        nh3: S.nh3,
        no2: S.no2,
        no3: S.no3,
        o2: S.o2,
        algae: S.algae,
        ph: S.ph,
        disease: S.dis,
        kh: S.kh,
      },
      capUnits,
      TB0,
      ichCarried,
      eatenFrac: fedSum > 0 ? eatenSum / fedSum : 1,
      peakDay: {
        nh3: series.nh3.indexOf(Math.max(...series.nh3)),
        no2: series.no2.indexOf(Math.max(...series.no2)),
      },
    },
  };
}
