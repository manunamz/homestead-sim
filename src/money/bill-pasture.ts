import type { Counts, Herd, PastureAnimal, PastureCond, PastureMetrics, PastureResult, PastureSeries } from '../sim/types';
import type { BillRow, Goods, PriceBook } from './types';
import type { Bill } from './bill';
import { addSetup, emptyBill, sum } from './bill';
import { KG_PER_BAG, usd } from './prices';
import { PASTURE_GRAIN } from '../sim/pasture-rules';

export function billPasture(res: PastureResult, c: PastureCond, book: PriceBook): Bill {
  const p: (key: string) => number = book.p;
  const S: PastureSeries = res.series;
  const bill: Bill = emptyBill();
  const A: number = c.area,
    NP: number = Number(c.paddocks) || 1,
    side: number = Math.sqrt(A * 10000),
    per: number =
      4 * side +
      (NP > 1 ? (Math.ceil(Math.sqrt(NP)) - 1) * side : 0) +
      ((c.layout || 'lane') === 'lane' && NP > 1 ? side : 0),
    b: number = p('build'),
    groups: Herd[] = res.groups,
    m: PastureMetrics = res.metrics;
  const n: number = S.week.length;
  const years: number = n / 52;
  addSetup(
    bill,
    `Fencing (${Math.round(per)} m)`,
    (per * ({ none: 0, basic: 4, electric: 2.5, proof: 14 } as Record<string, number>)[c.fence] +
      (c.fence === 'electric' ? 300 : 0)) *
      b,
    20,
  );
  addSetup(
    bill,
    ({ shed: 'Open shed', barn: 'Barn and coop' } as Record<string, string>)[c.shelter] || 'Shelter',
    ({ none: 0, shed: 2500, barn: 12000 } as Record<string, number>)[c.shelter] * b,
    30,
  );
  addSetup(
    bill,
    'Water',
    (c.water === 'trough' ? 300 + (c.layout === 'portable' && NP > 1 ? NP * 150 : 0) : 0) * b,
    12,
  );
  const eaters: number = sum(groups, (g: Herd) => g.n0 * (PASTURE_GRAIN[g.sp.id] || 0));
  if ((c.storage || 'open') === 'bins' && eaters > 0)
    addSetup(bill, 'Lidded metal feed bins', Math.ceil((eaters * 30) / 60) * 40 * b, 15);
  groups.forEach((g: Herd) => addSetup(bill, g.sp.name, g.n0 * p('buy.' + g.sp.id), null));
  const head = (f: (s: PastureAnimal) => boolean): number =>
      sum(
        groups.filter((g: Herd) => f(g.sp)),
        (g: Herd) => g.n0,
      ),
    grazers: number = head((s: PastureAnimal) => s.dm >= 1),
    tested: boolean =
      (c.vet || 'minimal') === 'targeted' && groups.some((g: Herd) => g.sp.tags.includes('smallrum')),
    au: number = sum(groups, (g: Herd) => g.n0 * g.sp.au),
    horses: number = head((s: PastureAnimal) => s.tags.includes('equine'));
  const done = (id: string, i: number): number => {
    const g: Herd | undefined = groups.find((x: Herd) => x.sp.id === id);
    return g && S.batches[id] ? S.batches[id][i] * g.n0 : 0;
  };
  bill.runAt = (i: number): BillRow[] => {
    const y: number = (i + 1) / 52;
    return [
      [
        `Hay bought${i === n - 1 ? ` (${(S.hay[i] / 1000).toFixed(1)} t)` : ''}`,
        S.hay[i] * p('hay'),
      ],
      [
        `Grain and pellets${i === n - 1 ? ` (${((S.grain[i] - S.pet[i]) / 1000).toFixed(1)} t)` : ''}`,
        (S.grain[i] - S.pet[i]) * p('feed'),
      ],
      ['Dog and cat food', S.pet[i] * p('petfood')],
      ['Mowing and baling your hay', S.hayMade[i] * p('baling')],
      [
        'Worming and vet',
        grazers * p('vet') * y +
          (S.doses[i] || 0) * p('dose') +
          (tested ? p('eggcount') * 6 * y : 0),
      ],
      ['Minerals', grazers * p('minerals') * y],
      [
        'Bedding',
        c.shelter === 'none'
          ? 0
          : (au + head((s: PastureAnimal) => s.tags.includes('poultry')) * 0.04) * p('bedding') * y,
      ],
      ['Farrier', horses * p('farrier') * y],
      [
        'Dog and cat care',
        (head((s: PastureAnimal) => s.id === 'lgd') * p('dogcare') +
          head((s: PastureAnimal) => s.id === 'barncat') * p('catcare')) *
          y,
      ],
      ['Hive care', head((s: PastureAnimal) => s.id === 'hive') * p('hivecare') * y],
      [
        'Rat control',
        (c.rodents === 'traps' ? p('traps') : c.rodents === 'bait' ? p('bait') : 0) * y,
      ],
      ['Fence energiser power', c.fence === 'electric' ? 28 * p('kwh') * 12 * y : 0],
      [
        'New batches of broilers or weaners',
        sum(
          groups,
          (g: Herd) => (S.batches[g.sp.id] ? S.batches[g.sp.id][i] : 0) * g.n0 * p('buy.' + g.sp.id),
        ),
      ],
      ['Butchering', done('broiler', i) * p('birdkill') + done('weaner', i) * p('pigkill')],
    ];
  };
  const egg = (i: number): Counts => S.eggsBy[i] || {};
  bill.goodsAt = (i: number): Goods[] => {
    const e: Counts = egg(i),
      hen: number =
        sum(
          Object.keys(e).filter((k: string) => k !== 'quail'),
          (k: string) => e[k],
        ) / 12,
      q: number = (e.quail || 0) / 12,
      tag = (l: string, v: number, u: string): string =>
        i === n - 1 ? `${l} (${Math.round(v).toLocaleString('en-US')} ${u})` : l;
    return [
      { label: tag('Eggs', hen, 'dozen'), kind: 'eggs', q: hen, price: p('eggs') },
      { label: tag('Quail eggs', q, 'dozen'), kind: 'quaileggs', q, price: p('quaileggs') },
      { label: tag('Milk', S.milk[i], 'L'), kind: 'milk', q: S.milk[i], price: p('milk') },
      { label: tag('Meat', S.meat[i], 'kg'), kind: 'meat', q: S.meat[i], price: p('meat') },
      {
        label: tag('Wool and fibre', S.wool[i], 'kg'),
        kind: 'wool',
        q: S.wool[i],
        price: p('wool'),
      },
      { label: tag('Honey', S.honey[i], 'kg'), kind: 'honey', q: S.honey[i], price: p('honey') },
    ];
  };
  bill.otherAt = (i: number): BillRow[] => [
    [
      'Young stock sold',
      sum(groups, (g: Herd) => (S.sold[g.sp.id] ? S.sold[g.sp.id][i] : 0) * p('young.' + g.sp.id)),
    ],
    ['Spare hay in the barn', (S.hayStore[i] || 0) * p('haysold')],
  ];
  bill.lost = sum(groups, (g: Herd) => {
    const k: number = sum(Object.entries(g.lost), ([w, v]: [string, number]) => (w.startsWith('born into') ? 0 : v)),
      grown: number = Math.min(k, g.n0 * Math.ceil(years));
    return grown * p('buy.' + g.sp.id) + (k - grown) * p('young.' + g.sp.id);
  });
  const dairy = (f: (s: PastureAnimal) => boolean): number => head(f);
  bill.hours =
    0.5 +
    (head((s: PastureAnimal) => s.tags.includes('poultry')) ? 1.2 : 0) +
    (grazers ? 1.2 + grazers * 0.03 : 0) +
    (dairy((s: PastureAnimal) => s.id === 'dairycow') ? 6 + 1.5 * dairy((s: PastureAnimal) => s.id === 'dairycow') : 0) +
    (dairy((s: PastureAnimal) => s.id === 'dairygoat') ? 4 + 0.7 * dairy((s: PastureAnimal) => s.id === 'dairygoat') : 0) +
    horses * 2 +
    head((s: PastureAnimal) => s.tags.includes('rooter')) * 0.5 +
    (m.moves / Math.max(1, n)) * 0.3;
  // break-even feed price for eggs
  const dozens: number =
    sum(
      Object.keys(egg(n - 1)).filter((k: string) => k !== 'quail'),
      (k: string) => egg(n - 1)[k],
    ) / 12;
  if (dozens > 1) {
    const layers: Herd[] = groups.filter(
      (g: Herd) => (g.sp.prod && g.sp.prod.eggs && g.sp.id !== 'quail') || g.sp.id === 'rooster',
    );
    const kg: number = sum(
      layers,
      (g: Herd) => sum(S.alive[g.sp.id], (x: number) => x) * (PASTURE_GRAIN[g.sp.id] || 0) * 7,
    );
    if (kg > 0) {
      bill.eggCost = (kg * p('feed')) / dozens;
      bill.eggEven = ((dozens * p('eggs')) / kg) * KG_PER_BAG;
      bill.unit.push(
        // eslint-disable-next-line hard/max-len -- one whole message
        `Your eggs cost ${usd(bill.eggCost)} a dozen in feed, against ${usd(p('eggs'))} at the shop. They break even on feed when a 50 lb bag costs less than ${usd(bill.eggEven)}.`,
      );
    }
  }
  if (m.totals.milk > 10) {
    const mk: Herd[] = groups.filter((g: Herd) => g.sp.prod && g.sp.prod.milk),
      share: number =
        sum(mk, (g: Herd) => g.n0 * g.sp.dm) /
        Math.max(
          1,
          sum(groups, (g: Herd) => g.n0 * g.sp.dm),
        );
    bill.milkCost =
      (S.hay[n - 1] * share * p('hay') +
        sum(mk, (g: Herd) => g.n0 * (PASTURE_GRAIN[g.sp.id] || 0) * 7 * n) * p('feed')) /
      m.totals.milk;
    bill.unit.push(
      `Milk cost about ${usd(bill.milkCost)} a litre in hay and grain, against ${usd(p('milk'))} at the shop.`,
    );
  }
  if (m.totals.meat > 5) {
    const mg: Herd[] = groups.filter((g: Herd) => g.sp.prod && g.sp.prod.meat);
    const cost: number =
      sum(
        mg,
        (g: Herd) =>
          sum(S.alive[g.sp.id], (x: number) => x) * (PASTURE_GRAIN[g.sp.id] || 0) * 7 * p('feed') +
          ((S.batches[g.sp.id] ? S.batches[g.sp.id][n - 1] : 0) + 1) * g.n0 * p('buy.' + g.sp.id),
      ) +
      done('broiler', n - 1) * p('birdkill') +
      done('weaner', n - 1) * p('pigkill');
    bill.meatCost = cost / m.totals.meat;
    bill.unit.push(
      `Meat cost ${usd(bill.meatCost)} a kg in stock, feed and butchering, against ${usd(p('meat'))} at the shop.`,
    );
  }
  bill.n = n;
  bill.years = years;
  return bill;
}
