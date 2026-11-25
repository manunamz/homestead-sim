import type { AqAnimal, AqCond, AqGroup, AqResult, AqSeries, AqStand } from '../sim/types';
import type { BillRow, Goods, PriceBook } from './types';
import type { Bill } from './bill';
import { addSetup, emptyBill, sum } from './bill';
import { fishBase, usd } from './prices';
import { ROOM_C } from '../sim/aquarium';

export function billAquarium(res: AqResult, c: AqCond, book: PriceBook): Bill {
  const p: (key: string) => number = book.p;
  const S: AqSeries = res.series;
  const bill: Bill = emptyBill();
  const V: number = c.volume,
    b: number = p('build');
  const n: number = S.day.length;
  const years: number = n / 365;
  const fp = (sp: AqAnimal): number => fishBase(sp) * book.scale,
    kwh: number = p('kwh');
  addSetup(bill, 'Tank, lid and stand', (40 + V * 1.2) * b, 12);
  addSetup(bill, 'Filter', ({ none: 0, sponge: 25, hob: 40, canister: 160 } as Record<string, number>)[c.filter] * b, 8);
  if (c.temp > ROOM_C) addSetup(bill, 'Heater', (25 + V * 0.1) * b, 4);
  addSetup(bill, 'Light', (30 + V * 0.4) * b, 6);
  addSetup(bill, 'Substrate and decor', (15 + V * 0.4) * b, 12);
  if (c.co2) addSetup(bill, 'CO₂ kit', 150 * b, 8);
  if (c.airstone) addSetup(bill, 'Air pump and stone', 20 * b, 4);
  if (c.quarantine !== false) addSetup(bill, 'Quarantine tank', 60 * b, 12);
  addSetup(bill, 'Test kit', 35 * b, 2);
  addSetup(
    bill,
    'Fish and invertebrates',
    sum(res.groups, (g: AqGroup) => g.n0 * fp(g.sp)),
    4,
  );
  addSetup(
    bill,
    'Plants',
    sum(res.stands || [], (st: AqStand) => st.count * 7 * book.scale),
    5,
  );
  const U: number = 6 * Math.pow(V / 1000, 2 / 3) * 6;
  const heatW: number[] = S.temp.map((T: number) => Math.max(0, T - ROOM_C) * U);
  const pumpW: number = ({ none: 0, sponge: 3, hob: 6, canister: 15 } as Record<string, number>)[c.filter] + (c.airstone ? 3 : 0),
    lightW: number = V * 0.18; // watts lost per °C through glass and surface
  const elec: number[] = S.temp.map(
    (T: number, i: number) => ((heatW[i] * 24 + pumpW * 24 + lightW * c.light) / 1000) * kwh,
  ),
    cum = (a: number[]): number[] => {
      let t: number = 0;
      return a.map((v: number) => (t += v));
    };
  const cE: number[] = cum(elec),
    cF: number[] = cum(S.feed.map((f: number) => (f * p('fishfood')) / 10));
  const day: number = book.scale / 30,
    media: number = (({ none: 0, sponge: 5, hob: 25, canister: 30 } as Record<string, number>)[c.filter] * book.scale) / 365,
    change: number = (V * c.wc) / 100 / 7;
  bill.runAt = (i: number): BillRow[] => [
    ['Electricity (heater, filter, light)', cE[i]],
    ['Food', cF[i]],
    ['Water', ((change * (i + 1)) / 1000) * p('water')],
    [
      'Water conditioner',
      (c.tapTreat || 'conditioner') === 'conditioner' ? change * 0.002 * book.scale * (i + 1) : 0,
    ],
    ['CO₂ refills', c.co2 ? 5 * day * (i + 1) : 0],
    ['Test strips', 3 * day * (i + 1)],
    ['Filter media', media * (i + 1)],
  ];
  bill.goodsAt = (): Goods[] => [];
  bill.otherAt = (i: number): BillRow[] => [
    [
      'Young traded to the shop',
      sum(
        res.groups.filter((g: AqGroup) => g.sp.kind === 'fish'),
        (g: AqGroup) => Math.max(0, S.pop[g.sp.id][i] - g.n0),
      ) * p('fishyoung'),
    ],
  ];
  bill.lost = sum(
    res.groups,
    (g: AqGroup) => Math.min(g.n0, sum(Object.values(g.deaths), (x: number) => x) + (g.eaten || 0)) * fp(g.sp),
  );
  bill.hours = 0.3 + (c.wc > 0 ? 0.2 + (V * c.wc) / 100 / 120 : 0);
  bill.unit.push(
    c.temp > ROOM_C
      // eslint-disable-next-line hard/max-len, @stylistic/max-len -- one whole message
      ? `The heater is ${Math.round(cE[n - 1] > 0 ? (sum(heatW, (w: number) => ((w * 24) / 1000) * kwh) / cE[n - 1]) * 100 : 0)}% of the power bill: every degree above the ${ROOM_C} °C room costs about ${usd(((U * 24) / 1000) * kwh * 30.4)} a month.`
      : 'No heater needed at this temperature, which keeps the power bill small.',
  );
  bill.note = `Electricity at $${kwh.toFixed(2)}/kWh with the room at ${ROOM_C} °C.`;
  bill.n = n;
  bill.years = years;
  return bill;
}
