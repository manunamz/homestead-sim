import type { Climate, Counts, Fx, GardenCond, GardenPlant, GardenResult, GardenSeries, GardenStand, Rng, SimEvent, Soil } from './types';
import { CLIMATES, SOILS } from '../data/garden';
import { BER_CROPS, DIRECT_SOWN, FRUITSET, GERM, PEST2 } from './garden-crops';
import { GP } from './lookup';
import { binom, clamp, mulberry32, plural, rangeGap } from './util';

// 'Weaner pig (to finish)' → 'Weaner pigs'

// GARDEN
const WEATHER_OFFSET: number = 57;
/** A stand an animal might eat, weighted by number and appeal. */
interface Bite {
  p: GardenStand;
  wgt: number;
}

export function simulateGarden(cond: GardenCond, stock: Counts, weeks: number, seed: number): GardenResult {
  const rng: Rng = mulberry32((seed || 1) + 99);
  const wrng: Rng = mulberry32((seed || 1) + WEATHER_OFFSET);
  const cl0: Climate = CLIMATES[cond.climate],
    soil: Soil = SOILS[cond.soil],
    bed: number = cond.area;
  const humAdj: number = ({ dry: -0.2, normal: 0, humid: 0.2 } as Record<string, number>)[cond.humidity || 'normal'];
  const cl: Climate = { ...cl0, humidity: clamp(cl0.humidity + humAdj!, 0.1, 0.95) };
  const cloudF: number = ({ sunny: 1, mixed: 0.82, overcast: 0.6 } as Record<string, number>)[cond.cloud || 'sunny'];
  const sc: string = cond.scenario || 'none';
  const L: number = Math.min(cl.frostFree, 40);
  const habitatBase: number = ({ low: 20, med: 45, high: 70 } as Record<string, number>)[cond.habitat];
  const plants: GardenStand[] = Object.entries(stock)
                                      .filter(([id, n]) => n > 0 && GP[id])
                                      .map(([id, n]) => {
                                        const sp: GardenPlant = GP[id];
                                        return {
                                          sp,
                                          n,
                                          n0: n,
                                          B: sp.tags.includes('perennial') ? 0.4 : 0.06,
                                          H: 0.9,
                                          Y: 0,
                                          area: sp.area,
                                          bolted: false,
                                          top: '',
                                          lost: {},
                                          harvestLogged: false,
                                          p2: PEST2(sp),
                                          germ: GERM(sp),
                                          succ: 1,
                                          pf2: 1,
                                        };
                                      });
  const S: Record<string, number> = {
    M: 0.75,
    N: ({ none: 25, some: 55, lots: 90 } as Record<string, number>)[cond.compost],
    P: habitatBase! * 0.6,
    Bn: habitatBase! * 0.4,
    A: habitatBase! < 30 ? 8 : 5,
    Sl: 8,
    F: 10,
    W: 4,
    C: 4,
    FB: 6,
    Ts: cl.spring - 2,
  };
  const bedT: string = cond.bed || 'ground',
    plan: string = cond.planting || 'calendar',
    cover: string = cond.cover || 'none',
    mesh: boolean = cover === 'mesh' || cover === 'both',
    fence: boolean = cover === 'fence' || cover === 'both',
    wild: string = cond.wildlife || 'low';
  const soilCap: number =
    soil.cap *
    (1 + ({ none: 0, some: 0.15, lots: 0.3 } as Record<string, number>)[cond.compost]!) *
    ({ ground: 1, raised: 0.9, container: 0.55 } as Record<string, number>)[bedT]!;
  const drainB: number = ({ ground: 0, raised: 0.25, container: 0.4 } as Record<string, number>)[bedT];
  const sowWeek: number = cl.frostFree < 40 ? 2 : 0;
  const series: GardenSeries = {
    week: [],
    yield: [],
    temp: [],
    tmin: [],
    rain: [],
    moisture: [],
    swing: [],
    water: [],
    soilT: [],
    caterpillars: [],
    fleabeetles: [],
    harvest: {},
    nitrogen: [],
    pollinators: [],
    beneficials: [],
    aphids: [],
    slugs: [],
    fungal: [],
    weeds: [],
    health: {},
    biomass: {},
    alive: {},
  };
  plants.forEach(p => {
    series.health[p.sp.id] = [];
    series.biomass[p.sp.id] = [];
    series.alive[p.sp.id] = [];
    series.harvest[p.sp.id] = [];
    p.p2 = PEST2(p.sp);
    p.germ = GERM(p.sp);
    p.succ = 1;
    p.pf2 = 1;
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
  const okWeeks: Counts = {
    moisture: 0,
    aphids: 0,
    fungal: 0,
    nitrogen: 0,
    slugs: 0,
    pollinators: 0,
    weeds: 0,
  };
  const needBees: boolean = plants.some(p => p.sp.poll >= 0.5);
  let seasonOver: boolean = false,
    aliveAtSeasonEnd: number | null = null,
    prevM: number = 0.75,
    swing: number = 0;
  for (let w: number = 0; w < weeks; w++) {
    // weather
    let T: number =
      w <= L
        ? cl.spring + (cl.peak - cl.spring) * Math.sin((Math.PI * w) / L)
        : cl.spring - (w - L) * 1.2;
    T += (wrng() - 0.5) * 5 + (cond.tempShift || 0) - (1 - cloudF!) * 3;
    let rainMul: number = 1,
      sunEff: number = cond.sun * cloudF!;
    if (sc === 'drought' && w >= 8 && w <= 18) {
      rainMul = 0.05;
      T += 3;
      once('sc', w, 'warn', 'Dry spell: weeks without rain');
    }
    if (sc === 'wet' && w >= 8 && w <= 20) {
      rainMul = 2.5;
      sunEff *= 0.7;
      once('sc', w, 'warn', 'Wet summer: rain most days');
    }
    if (sc === 'heatwave' && w >= 11 && w <= 14) {
      T += 10;
      once('sc', w, 'warn', 'Heatwave');
    }
    if (sc === 'coldspring' && w <= 6) {
      T -= 4;
      once('sc', w, 'warn', 'Cold spring: slow starts');
    }
    let Tmin: number = T - 6 + (wrng() - 0.5) * 3;
    if (sc === 'latefrost' && w === 3) {
      Tmin = Math.min(Tmin, -3);
      ev(w, 'bad', 'Late frost, a hard one');
    }
    if (w <= 2 && cl.frostFree < 40 && wrng() < (cl.frostFree < 24 ? 0.2 : 0.1)) {
      Tmin = Math.min(Tmin, -0.5);
      ev(w, 'bad', 'Late spring frost');
    }
    if (w > L && cl.frostFree < 40 && Tmin < 0) once('autumnfrost', w, 'bad', 'First autumn frost');
    let rain: number = cond.rain * rainMul * Math.exp((wrng() - 0.5) * 1.1);
    const r: number = wrng();
    if (r < 0.08 && rainMul >= 1) {
      rain *= 2.6;
      ev(w, 'warn', `Storm week: ${Math.round(rain)} mm`, { fx: 'storm' });
    } else if (r < 0.17) rain *= 0.12;
    if (T > 33 && sc !== 'heatwave')
      once('heat' + Math.floor(w / 6), w, 'warn', `Heatwave: ${Math.round(T)} °C`);
    // canopy & shading
    const stand = (p: GardenStand): number => p.n * p.area * Math.max(p.B, 0.15);
    const used: number = plants.reduce((s, p) => s + stand(p), 0);
    const ratio: number = used / bed;
    const canopy: number = Math.min(1, used / bed);
    const groundcover: number = clamp(
      plants.filter(p => p.sp.tags.includes('groundcover')).reduce((s, p) => s + stand(p), 0) / bed,
      0,
      1,
    );
    // water balance
    const ET: number =
      22 *
      clamp(T / 22, 0.4, 1.8) *
      (sunEff / 7) *
      (0.6 + 0.4 * canopy) *
      (1 - cl.humidity * 0.25) *
      (cond.mulch ? 0.7 : 1) *
      (1 - 0.2 * groundcover) *
      ({ ground: 1, raised: 1.08, container: 1.3 } as Record<string, number>)[bedT]!;
    let irr: number = 0,
      wetLeaves: number = rain > 12 ? 1 : rain > 4 ? 0.5 : 0;
    if (cond.irrigation === 'drip' && S.M < 0.55) irr = (0.75 - S.M) * soilCap;
    if (cond.irrigation === 'sprinkler' && S.M < 0.9) {
      irr = 25;
      wetLeaves = 1;
    }
    const weedET: number = (S.W / 100) * 6;
    S.M += (rain + irr - ET - weedET) / soilCap;
    if (S.M > 1) {
      S.M = 1 + (S.M - 1) * (1 - clamp(soil.drain + drainB!, 0, 0.95));
    }
    if (bedT === 'container' && irr > 0) S.N! -= S.N! * 0.04 * clamp(irr / soilCap, 0, 1); // watering washes nutrients out of the pot
    S.Ts +=
      (T +
        ({ ground: 0, raised: 1.5, container: 2.5 } as Record<string, number>)[bedT]! * (T < 20 ? 1 : 0.6) -
        (cond.mulch && w < 8 ? 1 : 0) -
        S.Ts) *
      0.35; // soil lags the air; raised beds and pots warm first, mulch keeps spring soil cool
    S.M = clamp(S.M, 0.02, 1.35);
    swing = 0.6 * swing + 0.4 * Math.abs(S.M - prevM);
    prevM = S.M;
    if (rain > 30) S.N! -= S.N! * 0.05 * soil.leach * (rain / 30);
    if (S.M < 0.3) once('drought' + Math.floor(w / 5), w, 'bad', 'Drought: the soil has dried out');
    if (S.M > 1.1)
      once('wet' + Math.floor(w / 5), w, 'bad', 'Waterlogged soil: roots are sitting in water');
    // shares for interactions
    const share = (f: (p: GardenStand) => boolean): number => clamp(plants.filter(f).reduce((s, p) => s + stand(p), 0) / bed, 0, 1);
    const fennelShare: number = share((p: GardenStand) => p.sp.tags.includes('allelopathic'));
    const supports: number = plants.filter(p => p.sp.tags.includes('support'))
                                   .reduce((s, p) => s + p.n * p.B, 0);
    const climbers: number = plants.filter(p => p.sp.tags.includes('climber')).reduce((s, p) => s + p.n, 0);
    const blight: boolean =
      plants.some(p => p.sp.id === 'tomato' && p.n > 0) &&
      plants.some(p => p.sp.id === 'potato' && p.n > 0);
    const repel: number = clamp(
      plants.reduce((s, p) => s + (p.sp.repel || 0) * stand(p) * 2, 0) / bed,
      0,
      0.25,
    ); // mixed planting gives modest associational resistance
    const aphidFood: number = plants.reduce((s, p) => s + stand(p) * p.sp.pests.aphid, 0);
    const trapShare: number =
      aphidFood > 0
        ? clamp(
            plants
              .filter(p => p.sp.tags.includes('trapCrop'))
              .reduce((s, p) => s + stand(p) * 0.9, 0) / aphidFood,
            0,
            0.15,
        )
        : 0;
    // weeds: bare, warm, moist soil grows them; canopy, mulch and groundcover suppress them; weeding knocks them back
    const bare: number = clamp(1 - canopy - (cond.mulch ? 0.6 : 0) - groundcover * 0.8, 0, 1);
    const weedGrow: number = T > 8 && S.M > 0.35 ? 10 * bare * (0.5 + 0.5 * clamp(S.N! / 60, 0, 1)) : 0;
    S.W += weedGrow * ({ ground: 1, raised: 0.6, container: 0.25 } as Record<string, number>)[bedT]! - 0.05 * S.W;
    if (cond.weeding === 'weekly') S.W *= 0.55;
    else if ((cond.weeding || 'monthly') === 'monthly' && w % 4 === 3) S.W *= 0.3;
    S.W = clamp(S.W, 1, 100);
    if (S.W < 35) okWeeks.weeds++;
    if (S.W > 55)
      once('weeds' + Math.floor(w / 8), w, 'warn', 'Weeds are taking over the bare ground');
    // populations
    const tempA: number = T > 12 && T < 30 ? 1 - Math.abs(T - 22) / 14 : 0;
    const spraying: boolean = cond.pest === 'spray' && S.A > 12;
    const controlA: number = cond.pest === 'organic' && S.A > 15 ? 0.3 : spraying ? 0.8 : 0;
    S.A +=
      S.A *
        (0.55 * tempA * (1 - repel) * Math.sqrt(clamp(aphidFood / bed, 0, 1)) -
          (S.Bn / 100) * 0.5 -
          0.1 -
          (rain > 35 ? 0.15 : 0)) *
        (1 - S.A / 100) -
      controlA * S.A;
    S.A = clamp(S.A, 1, 100);
    if (spraying) ev(w, 'warn', 'Insecticide sprayed');
    const moistF: number = clamp((S.M - 0.6) / 0.5, 0, 1);
    S.Sl +=
      S.Sl *
      (0.25 * moistF * (0.4 + cl.humidity) +
        (cond.mulch ? 0.08 : 0) -
        (S.Bn / 100) * 0.3 -
        (S.M < 0.4 ? 0.3 : 0.15) -
        (cond.pest === 'organic' && S.Sl > 15 ? 0.3 : 0) -
        (bedT === 'container' ? 0.08 : 0)) *
      (1 - S.Sl / 100);
    S.Sl = clamp(S.Sl, 1, 100);
    const wet: number = clamp((rain / 40) * 0.5 + wetLeaves * 0.3 + (cl.humidity - 0.4), 0, 1.5);
    const tempF: number = T > 15 && T < 28 ? 1 : 0.4;
    const dense: number = ratio > 0.8 ? 0.4 * (ratio - 0.8) : 0;
    S.F +=
      10 * wet * tempF * (1 + dense) * (blight ? 1.4 : 1) - 6 * (1 - Math.min(wet, 1)) - 0.25 * S.F;
    S.F = clamp(S.F, 2, 100);
    const pollTarget: number =
      habitatBase! +
      clamp(
        (plants.reduce((s, p) => s + (p.sp.attractPoll || 0) * stand(p), 0) / bed) * 120,
        0,
        55,
      );
    S.P += 0.25 * (pollTarget - S.P);
    if (spraying) S.P *= 0.45;
    const benTarget: number =
      habitatBase! * 0.6 +
      clamp(
        (plants.reduce((s, p) => s + (p.sp.attractBen || 0) * stand(p), 0) / bed) * 110,
        0,
        50,
      ) +
      S.A * 0.3;
    S.Bn += 0.2 * (benTarget - S.Bn);
    if (spraying) S.Bn *= 0.3;
    S.P = clamp(S.P, 2, 100);
    S.Bn = clamp(S.Bn, 2, 100);
    const catFood: number = clamp(
        plants.reduce((s, p) => s + (p.n > 0 && w >= (p.sowW ?? 99) ? stand(p) * p.p2.cat : 0), 0) /
          bed,
        0,
        1,
      ),
      fbFood: number = clamp(
        plants.reduce(
          (s, p) => s + (p.n > 0 && w >= (p.sowW ?? 99) && p.B < 0.4 ? stand(p) * p.p2.fb * 4 : 0),
          0,
        ) / bed,
        0,
        1,
      );
    const catT: number = T > 14 && T < 32 ? 1 : 0.2;
    S.C +=
      S.C *
        (0.5 * catT * Math.sqrt(catFood) * (mesh ? 0.1 : 1) - (S.Bn / 100) * 0.35 - 0.12) *
        (1 - S.C / 100) -
      (cond.pest === 'organic' && S.C > 15 ? 0.35 * S.C : 0) -
      (spraying ? 0.8 * S.C : 0) +
      (mesh ? 0 : 0.6 * catFood * catT);
    S.C = clamp(S.C, 1, 100);
    S.FB +=
      S.FB *
        (0.45 *
          (T > 14 ? 1 : 0.3) *
          (S.M < 0.5 ? 1.3 : 0.7) *
          Math.sqrt(fbFood) *
          (mesh ? 0.1 : 1) -
          0.15 -
          (rain > 25 ? 0.15 : 0)) *
        (1 - S.FB / 100) +
      (mesh ? 0 : 0.8 * fbFood);
    S.FB = clamp(S.FB, 1, 100);
    if (S.C > 40)
      once(
        'cat' + Math.floor(w / 6),
        w,
        'bad',
        'Caterpillars stripping the brassicas: cabbage white eggs under every leaf',
      );
    if (S.FB > 40)
      once(
        'fb' + Math.floor(w / 6),
        w,
        'bad',
        'Flea beetles shot-holing the seedlings in the warm, dry spell',
      );
    // rabbits and deer: a visit eats seedlings (rabbits) or strips tops (deer) unless fenced
    if (wild !== 'low') {
      const visits: [string, number][] = [['rabbit', 0.22]];
      if (wild === 'deer') visits.push(['deer', 0.12]);
      visits.forEach(([who, pr]) => {
        if (rng() < pr * (fence ? 0.05 : 1)) {
          const pool: Bite[] = plants.filter(p => p.n > 0 && w >= (p.sowW ?? 99) && (who === 'deer' || p.B < 0.6))
                                     .map(p => ({ p, wgt: p.n * p.p2.browse }));
          const tot: number = pool.reduce((s: number, x: Bite) => s + x.wgt, 0);
          if (tot > 0) {
            let r: number = rng() * tot;
            const hit: GardenStand = (pool.find((x: Bite) => (r -= x.wgt) <= 0) || pool[pool.length - 1]).p;
            if (who === 'rabbit') {
              const k: number = Math.min(hit.n, 1 + Math.floor(rng() * 4 * hit.p2.browse));
              hit.n -= k;
              hit.lost.rabbits = (hit.lost.rabbits || 0) + k;
              ev(w, 'death', `Rabbits ate ${k} ${plural(hit.sp.name, k)} overnight`, {
                fx: 'rabbit',
                sp: hit.sp.id,
                n: k,
              });
            } else {
              plants.forEach(q => {
                if (q.n > 0 && q.p2.browse >= 0.5) q.B *= 0.55;
              });
              hit.H *= 0.8;
              ev(
                w,
                'death',
                `Deer browsed the bed overnight: ${hit.sp.name.toLowerCase()} and the other soft greens stripped to stalks`,
                { fx: 'deer', sp: hit.sp.id },
              );
            }
          }
        }
      });
    }
    if (S.A > 40) once('aphid' + Math.floor(w / 6), w, 'bad', 'Aphid outbreak');
    if (S.Sl > 45) once('slug' + Math.floor(w / 6), w, 'bad', 'Slug boom in the damp');
    if (S.F > 50)
      once(
        'fungal' + Math.floor(w / 6),
        w,
        'bad',
        blight
          ? 'Late blight spreading between tomatoes and potatoes'
          : 'Fungal disease taking hold (mildew, rots)',
      );
    if (S.N! < 15) once('nlow' + Math.floor(w / 8), w, 'warn', 'Soil nitrogen running out');
    if (S.M >= 0.35 && S.M <= 1.0) okWeeks.moisture++;
    if (S.A < 40) okWeeks.aphids++;
    if (S.F < 40) okWeeks.fungal++;
    if (S.N! >= 15) okWeeks.nitrogen++;
    if (S.Sl < 45) okWeeks.slugs++;
    if (!needBees || S.P >= 35) okWeeks.pollinators++;
    // plants
    let nUse: number = 0,
      nFix: number = 0;
    plants.forEach(p => {
      const sp: GardenPlant = p.sp;
      if (p.n <= 0) return;
      if (p.sowW === undefined) {
        const ready: boolean =
          plan === 'once'
            ? true
            : w >= (sp.frost >= 0 ? sowWeek : 0) &&
              (S.Ts >= p.germ || w >= sowWeek + 6) &&
              !(w > L - 2);
        if (ready) {
          p.sowW = w;
          p.B = sp.tags.includes('perennial') ? 0.4 : 0.06;
          if (S.Ts < p.germ - 3 && DIRECT_SOWN.includes(sp.id)) {
            const k: number = binom(p.n, clamp((p.germ - S.Ts) / 10, 0.15, 0.7), rng);
            if (k > 0) {
              p.n -= k;
              p.lost['seed rotted in cold soil'] = (p.lost['seed rotted in cold soil'] || 0) + k;
              ev(
                w,
                'death',
                `${k} ${plural(sp.name, k)} rotted in cold soil (${S.Ts.toFixed(0)} °C, needs ${p.germ} °C)`,
                { fx: 'wilt', sp: sp.id, n: k },
              );
            }
          }
          if (
            plan === 'succession' &&
            sp.mat <= 9 &&
            sp.yieldKg > 0 &&
            !sp.tags.includes('perennial') &&
            sp.area <= 0.15
          ) {
            p.succ = clamp(Math.floor((L - w - sp.mat) / 3) + 1, 1, 4);
            p.pf2 = 1 + 0.7 * (p.succ - 1);
          }
          if (w > 0 && plan !== 'once')
            once(
              'sow' + w,
              w,
              'info',
              `Sowing and planting: ${plants
                .filter(q => q.sowW === w)
                .map(q => q.sp.name.toLowerCase())
                .join(', ')} (soil ${S.Ts.toFixed(0)} °C)`,
            );
        } else {
          p.B = 0.03;
          return;
        }
      }
      if (p.succ > 1 && p.bolted && (w - p.sowW) % 3 === 0 && w < L - sp.mat) {
        p.bolted = false;
      } // a fresh sowing replaces the bolted one
      if (sp.tags.includes('invasive')) p.area = Math.min(sp.area * 14, p.area * 1.12);
      if (sp.tags.includes('spreads')) p.area = Math.min(sp.area * 4, p.area * 1.05);
      const taller: number =
        plants
          .filter(q => q !== p && q.n > 0 && q.sp.h > sp.h + 0.3)
          .reduce((s, q) => s + stand(q), 0) / bed;
      const shadeFrac: number = clamp(taller * 0.8, 0, 0.7);
      let lightF: number = clamp((sunEff * (1 - shadeFrac)) / sp.sun, 0.2, 1);
      const shaded: boolean = shadeFrac > 0.3;
      if (sp.tags.includes('shadeTolerant') && T > 24) lightF = Math.max(lightF, 0.9);
      const diff: number = S.M - sp.water;
      const wetStart: number = sp.tags.includes('dryLover')
                              ? ({ sandy: 1.0, loam: 0.82, clay: 0.7 } as Record<string, number>)[cond.soil]
                              : 1.0;
      const wf: number =
        diff < 0
          ? clamp(1 + diff / (sp.tags.includes('dryLover') ? 0.6 : 0.35), 0.05, 1)
          : S.M > wetStart!
            ? clamp(1 - (S.M - wetStart!) / 0.3, 0.1, 1)
            : 1;
      let tf: number =
        T < sp.tOpt[0] ? 1 - (sp.tOpt[0] - T) / 12 : T > sp.tOpt[1] ? 1 - (T - sp.tOpt[1]) / 12 : 1;
      if (shaded && T > sp.tOpt[1]) tf += 0.25;
      tf = clamp(tf, 0.15, 1);
      const nf: number = sp.n < 0 ? 1 : clamp(S.N! / 30, 0.15, 1);
      const pd: number = rangeGap(sp.ph, cond.ph);
      const phF: number = clamp(1 - pd * 0.35 * (sp.tags.includes('acidLover') ? 1.6 : 1), 0.15, 1);
      let allelo: number = 1;
      if (!sp.tags.includes('allelopathic')) allelo *= 1 - clamp(fennelShare * 3, 0, 0.45);
      let crowdF: number = ratio > 1 ? Math.pow(1 / ratio, sp.tags.includes('invasive') ? 0.3 : 0.8) : 1;
      let climbF: number = 1;
      if (sp.tags.includes('climber') && sp.id !== 'cucumber') {
        climbF = supports >= climbers * 0.6 ? 1 : supports > 0 ? 0.85 : 0.72;
      }
      if (sp.id === 'carrot' && cond.soil === 'clay') crowdF *= 0.8;
      const weedF: number = 1 - (S.W / 100) * 0.65 * (sp.h < 0.5 ? 1.15 : 0.85);
      const G: number = wf * tf * lightF * nf * phF * allelo * crowdF * climbF * weedF;
      const r: number = 6 / sp.mat;
      p.B = clamp(p.B + r * p.B * (1 - p.B) * G, 0.02, 1);
      if (sp.n > 0) nUse += (sp.n * p.n * p.B * 0.5 * nf) / bed;
      else
        // grain legumes keep most of it until their residue rots
        nFix += ((-sp.n * p.n * p.B * 0.5) / bed) * (sp.tags.includes('groundcover') ? 0.6 : 0.15);
      // damage
      const aphidDmg: number =
        (S.A / 100) *
        sp.pests.aphid *
        0.25 *
        (sp.tags.includes('trapCrop') ? 1 + trapShare : 1 - trapShare);
      const slugDmg: number =
        (S.Sl / 100) * sp.pests.slug * 0.2 * clamp(1.5 - p.B, 0.3, 1.5) +
        (S.C / 100) * p.p2.cat * 0.15 +
        (S.FB / 100) * p.p2.fb * (p.B < 0.4 ? 0.35 : 0.05);
      let fungDmg: number =
        (S.F / 100) * sp.pests.fungal * 0.25 * (blight && sp.tags.includes('blightHost') ? 1.6 : 1);
      const wiltDmg: number =
        S.M < 0.25 && !sp.tags.includes('dryLover')
          ? clamp((0.25 - S.M) / 0.25, 0, 1) * 0.12 * clamp(sp.water / 0.6, 0.5, 1.3)
          : 0;
      const scorchDmg: number =
        T > sp.tOpt[1] + 3 && !shaded ? clamp((T - sp.tOpt[1] - 3) / 10, 0, 1) * 0.1 : 0;
      fungDmg += wiltDmg + scorchDmg;
      if (sp.tags.includes('dryLover') && S.M > 0.7) fungDmg += (S.M - 0.7) * 0.5;
      const factors: Counts = {
        water: wf,
        temperature: tf,
        light: lightF,
        nitrogen: nf,
        'soil pH': phF,
        'neighbour chemistry': allelo,
        crowding: crowdF,
        support: climbF,
        weeds: weedF,
      };
      let top: string = '',
        tv: number = 1;
      for (const [k, v] of Object.entries(factors))
        if (v < tv) {
          tv = v;
          top = k;
        }
      const dmg: Counts = {
        aphids: aphidDmg,
        slugs: slugDmg,
        disease: fungDmg - wiltDmg - scorchDmg,
        drought: wiltDmg,
        heat: scorchDmg,
      };
      for (const [k, v] of Object.entries(dmg))
        if (1 - v * 3 < tv) {
          tv = 1 - v * 3;
          top = k;
        }
      p.H = clamp(
        p.H +
          0.3 *
            (Math.min(
              wf,
              tf,
              Math.max(nf, 0.35),
              phF,
              allelo,
              crowdF + 0.1,
              climbF + 0.1,
              weedF + 0.2,
            ) -
              p.H) -
          aphidDmg -
          slugDmg -
          fungDmg,
        0,
        1,
      );
      p.top = top;
      if (sp.tags.includes('bolts') && T > 26 && !shaded && p.B > 0.5 && !p.bolted) {
        p.bolted = true;
        ev(w, 'warn', `${sp.name} bolted in the heat`, { fx: 'bolt', sp: sp.id });
      }
      // frost
      if (Tmin < sp.frost) {
        const kill: number = clamp((sp.frost - Tmin) / 4, 0.15, 1);
        const k: number = binom(p.n, kill, rng);
        if (k > 0) {
          p.n -= k;
          p.lost.frost = (p.lost.frost || 0) + k;
          ev(w, 'death', `Frost killed ${k} ${plural(sp.name, k)}`, {
            fx: 'frost',
            sp: sp.id,
            n: k,
          });
        }
      }
      if (p.H < 0.15 && p.n > 0) {
        const k: number = binom(p.n, ((0.15 - p.H) / 0.15) * 0.5 + 0.1, rng);
        if (k > 0) {
          p.n -= k;
          p.lost[top] = (p.lost[top] || 0) + k;
          ev(w, 'death', `${k} ${plural(sp.name, k)} died (${top})`, {
            fx: 'wilt',
            sp: sp.id,
            n: k,
          });
        }
      }
      // yield
      let pf: number = 1 - sp.poll * (1 - clamp(S.P / 70, 0, 1) * (mesh ? 0.2 : 1));
      if (mesh && sp.poll >= 0.5 && p.B > 0.5)
        once(
          'meshbees',
          w,
          'warn',
          `Mesh is keeping the bees off the ${sp.name.toLowerCase()} flowers`,
        );
      if (sp.tags.includes('windPollinated')) pf = clamp(p.n / 12, 0.3, 1);
      const fs: number[] = FRUITSET[sp.id];
      let setF: number = 1;
      if (fs) {
        const Tday: number = T + 5;
        const lowN: number = Tmin < fs[0] ? clamp(1 - (fs[0] - Tmin) / 6, 0.2, 1) : 1,
          hotD: number = Tday > fs[1] ? clamp(1 - (Tday - fs[1]) / 5, 0, 1) : 1,
          hotN: number = Tmin > fs[2] ? clamp(1 - (Tmin - fs[2]) / 4, 0, 1) : 1;
        setF = lowN * hotD * hotN;
        if (setF < 0.6 && p.B > 0.55 && p.n > 0 && w <= L && (p.hw || 0) < sp.mat * 0.6)
          once(
            'set' + sp.id + Math.floor(w / 6),
            w,
            'warn',
            // eslint-disable-next-line hard/max-len, @stylistic/max-len -- one whole message
            `${sp.name} dropping flowers: ${hotD < 1 ? `days near ${Math.round(Tday)} °C` : hotN < 1 ? `nights above ${fs[2]} °C` : `nights below ${fs[0]} °C`} stop fruit setting`,
          );
      }
      let berF: number = 0;
      if (BER_CROPS.includes(sp.id))
        berF = clamp((swing - 0.07) * 3, 0, 0.45) + (S.M < 0.3 ? 0.12 : 0);
      const window_: number = sp.mat * 0.6 * p.pf2;
      if (
        sp.yieldKg > 0 &&
        p.B > 0.55 &&
        !p.bolted &&
        T > sp.tOpt[0] - 5 &&
        p.n > 0 &&
        (p.hw || 0) < window_
      ) {
        p.hw = (p.hw || 0) + 1;
        const inc: number = (sp.yieldKg * p.n * p.B * p.H * pf * setF * weedF) / (sp.mat * 0.6);
        if (berF > 0.08) {
          p.ber = (p.ber || 0) + inc * berF;
          once(
            'ber' + sp.id,
            w,
            'bad',
            `Blossom-end rot on the ${sp.name.toLowerCase()}: soil swinging between dry and wet`,
          );
        }
        p.Y = Math.min(p.Y + inc * (1 - berF), sp.yieldKg * p.n0 * p.pf2);
        if (!p.harvestLogged) {
          p.harvestLogged = true;
          ev(w, 'good', `${sp.name} harvest begins`, { fx: 'harvest', sp: sp.id });
        }
      }
    });
    S.N = clamp(S.N! - nUse + nFix + 1.2 - (S.W / 100) * 1.5, 0, 120);
    if (aliveAtSeasonEnd === null && (w === Math.min(L, weeks - 1) || (w > L && Tmin < 0))) {
      aliveAtSeasonEnd = plants.reduce((s, p) => s + p.n, 0);
    }
    if (!seasonOver && w > L && Tmin < 0 && cl.frostFree < 40) {
      seasonOver = true;
      ev(w, 'info', 'Season over: frost takes the tender crops');
    }
    series.week.push(w);
    series.yield.push(plants.reduce((s, p) => s + p.Y, 0));
    series.temp.push(T);
    series.tmin.push(Tmin);
    series.rain.push(rain + irr);
    series.moisture.push(S.M);
    series.swing.push(swing);
    series.soilT.push(S.Ts);
    series.caterpillars.push(S.C);
    series.fleabeetles.push(S.FB);
    series.water.push(
      (series.water.length ? series.water[series.water.length - 1] : 0) + irr * bed,
    );
    series.nitrogen.push(S.N);
    series.pollinators.push(S.P);
    series.beneficials.push(S.Bn);
    series.aphids.push(S.A);
    series.slugs.push(S.Sl);
    series.fungal.push(S.F);
    series.weeds.push(S.W);
    plants.forEach(p => {
      series.harvest[p.sp.id].push(p.Y - (p.lastY || 0));
      p.lastY = p.Y;
      series.health[p.sp.id].push(p.n > 0 ? p.H : 0);
      series.biomass[p.sp.id].push(p.n > 0 ? p.B : 0);
      series.alive[p.sp.id].push(p.n);
    });
    plants.forEach(p => {
      if (p.n === 0 && !p.gone) {
        p.gone = true;
        p.goneWeek = w;
        ev(w, 'death', `${p.sp.name}: all gone`);
      }
    });
    if (plants.some(p => p.sp.tags.includes('invasive') && p.area > p.sp.area * 4))
      once('mint', w, 'warn', 'Mint runners have spread across much of the bed');
  }
  const n0: number = plants.reduce((s, p) => s + p.n0, 0);
  const seasonEnd: number = Math.min(L, weeks);
  const pooledS: number = n0
                         ? (aliveAtSeasonEnd === null ? plants.reduce((s, p) => s + p.n, 0) : aliveAtSeasonEnd) / n0
                         : 1;
  const perSpS: number = plants.length
                        ? plants.reduce(
                          (s, p) => s + (p.goneWeek !== undefined && p.goneWeek <= seasonEnd ? 0 : 1),
                          0,
                        ) / plants.length
                        : 1;
  const survival: number = 0.5 * pooledS + 0.5 * perSpS;
  const extinct: string[] = plants.filter(p => p.goneWeek !== undefined && p.goneWeek <= seasonEnd)
                                  .map(p => p.sp.name);
  // succession raises the bar, but not by the full extra harvest
  const potential: number = plants.reduce((s, p) => s + p.sp.yieldKg * p.n0 * (1 + 0.35 * (p.pf2 - 1)), 0);
  const yieldTotal: number = plants.reduce((s, p) => s + p.Y, 0);
  const yieldFrac: number = potential > 0 ? clamp(yieldTotal / potential, 0, 1) : 1;
  const wn: number = weeks;
  const stability: number =
    (okWeeks.moisture +
      okWeeks.aphids +
      okWeeks.fungal +
      okWeeks.nitrogen +
      okWeeks.slugs +
      okWeeks.pollinators +
      okWeeks.weeds) /
    (7 * wn);
  const beeCrops: boolean = plants.some(p => p.sp.poll >= 0.5);
  const roles: Record<string, boolean> = {
    'Nitrogen supply':
      cond.compost !== 'none' ||
      plants.some(p => p.sp.n < 0 && p.sp.tags.includes('groundcover')) ||
      plants.reduce((s, p) => s + Math.max(0, p.sp.n) * p.n0 * p.sp.area, 0) / bed < 0.6,
    'Pollinator flowers': !beeCrops || plants.some(p => (p.sp.attractPoll || 0) >= 0.5),
    'Predator habitat (umbels, marigold)': plants.some(p => (p.sp.attractBen || 0) >= 0.5),
    'Soil cover (mulch or groundcover)':
      cond.mulch || plants.some(p => p.sp.tags.includes('groundcover')),
    'No broad-spectrum spray': cond.pest !== 'spray',
    'Bed not overplanted': plants.reduce((s, p) => s + p.n0 * p.sp.area, 0) <= bed * 1.1,
    'Fenced where rabbits or deer visit': wild === 'low' || fence,
    'Sown when the soil is warm enough':
      plan !== 'once' || !plants.some(p => p.sp.frost >= 0 || p.germ >= 12),
  };
  const roleScore: number = Object.values(roles).filter(Boolean).length / Object.keys(roles).length;
  const healthW: number =
    plants.reduce((s, p) => s + p.H * p.n, 0) /
    Math.max(
      1,
      plants.reduce((s, p) => s + p.n, 0),
    );
  const empty: boolean = !plants.length,
    noCrops: boolean = !empty && potential <= 0;
  let score: number = empty
                     ? 0
                     : Math.round(
                       100 *
                           (noCrops
                             ? 0.5 * survival + 0.5 * stability
                             : 0.3 * survival + 0.4 * yieldFrac + 0.3 * stability) *
                           (extinct.length ? 0.7 : 1),
                     );
  if (noCrops) score = Math.min(score, 79);
  return {
    mode: 'garden',
    series,
    events,
    plants,
    metrics: {
      empty,
      noCrops,
      plan,
      extinct,
      survival,
      yieldFrac,
      yieldTotal,
      potential,
      stability,
      roles,
      roleScore,
      health: healthW,
      score,
      okWeeks,
      weeks: wn,
      end: { ...S },
    },
  };
}
