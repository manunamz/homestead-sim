import type { GardenCond, GardenResult, GardenSeries, GardenStand } from '../sim/types';
import type { BillRow, Goods, PriceBook } from './types';
import type { Bill } from './bill';
import { addSetup, emptyBill, sum } from './bill';
import { CROP_PRICE, TRANSPLANT } from './prices';
import { GP } from '../sim/lookup';

export function billGarden(res: GardenResult, c: GardenCond, book: PriceBook): Bill {
  const p: (key: string) => number = book.p;
  const S: GardenSeries = res.series;
  const bill: Bill = emptyBill();
  const A: number = c.area,
    bed: string = c.bed || 'ground',
    w: number = Math.sqrt(2 * A),
    per: number = 3 * w + 3.6,
    plants: GardenStand[] = res.plants,
    b: number = p('build');
  const n: number = S.week.length;
  const years: number = 1;
  addSetup(
    bill,
    ({
      ground: 'Digging and edging',
      raised: 'Raised bed frame and soil',
      container: 'Pots and potting mix',
    } as Record<string, string>)[bed],
    A * ({ ground: 5, raised: 45, container: 30 } as Record<string, number>)[bed] * b,
    ({ ground: 15, raised: 10, container: 5 } as Record<string, number>)[bed],
  );
  if (c.irrigation === 'drip') addSetup(bill, 'Drip line and timer', (25 + A * 4) * b, 6);
  if (c.irrigation === 'sprinkler') addSetup(bill, 'Sprinkler and hose', 35 * b, 6);
  const cover: string = c.cover || 'none';
  if (cover === 'mesh' || cover === 'both') addSetup(bill, 'Insect mesh and hoops', (A * 3 + 10) * b, 5);
  if (cover === 'fence' || cover === 'both')
    addSetup(
      bill,
      c.wildlife === 'deer' ? 'Deer fence' : 'Rabbit fence',
      per * (c.wildlife === 'deer' ? 14 : 6) * b,
      12,
    );
  addSetup(bill, 'Tools and hose', 40 * b, 10);
  addSetup(
    bill,
    'Perennial plants',
    sum(
      plants.filter((q: GardenStand) => q.sp.tags.includes('perennial')),
      (q: GardenStand) => q.n0,
    ) * p('perennial'),
    8,
  );
  const seeds: number = sum(
    plants.filter((q: GardenStand) => !q.sp.tags.includes('perennial')),
    (q: GardenStand) =>
      TRANSPLANT.includes(q.sp.id) ? q.n0 * p('transplant') : p('seed') * (q.succ > 1 ? 2 : 1),
  );
  bill.runAt = (i: number): BillRow[] => [
    ['Seeds and transplants', seeds],
    ['Compost', A * ({ none: 0, some: 1, lots: 2 } as Record<string, number>)[c.compost] * p('compost')],
    ['Mulch', c.mulch ? A * p('mulch') : 0],
    ['Irrigation water', (S.water[i] / 1000) * p('water')],
    ['Pest control', ({ none: 0, organic: 20, spray: 25 } as Record<string, number>)[c.pest] * book.scale],
    ['Slow-release feed', bed === 'container' ? A * 3 * book.scale : 0],
  ];
  const price = (id: string): number =>
    CROP_PRICE[id] != null
      ? p('crop.' + id)
      : (GP[id].grp === 'Herbs' ? 25 : GP[id].grp === 'Fruit' ? 6 : 4) * book.scale;
  const picked: Record<string, number[]> = {};
  plants.forEach((q: GardenStand) => {
    let t: number = 0;
    picked[q.sp.id] = S.harvest[q.sp.id].map((v: number) => (t += v));
  });
  bill.goodsAt = (i: number): Goods[] =>
    plants
      .filter((q: GardenStand) => picked[q.sp.id][i] > 0.01)
      .map((q: GardenStand) => ({
        label: i === n - 1 ? `${q.sp.name} (${picked[q.sp.id][i].toFixed(1)} kg)` : q.sp.name,
        kind: q.sp.grp === 'Herbs' ? 'herbs' : q.sp.grp === 'Fruit' ? 'fruit' : 'veg',
        q: picked[q.sp.id][i],
        price: price(q.sp.id),
      }));
  const kg: number = sum(plants, (q: GardenStand) => q.Y);
  bill.hours =
    0.3 +
    A * (0.04 + ({ none: 0, monthly: 0.01, weekly: 0.04 } as Record<string, number>)[c.weeding || 'monthly']) +
    (kg * 0.06) / Math.max(1, n);
  bill.kg = kg;
  bill.note = 'Perennial plants are counted once, under setup.';
  bill.n = n;
  bill.years = years;
  return bill;
}
