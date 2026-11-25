/** The bill: what a run cost, what it produced, and what that was worth to the household. */

import type { AqCond, AqGroup, GardenCond, Herd, PastureCond, SimResult } from '../sim/types';
import type { BillRow, Goods, Ledger, PriceBook, SetupRow } from './types';
import type { Bill } from './bill';
import { sum } from './bill';
import { billAquarium } from './bill-aquarium';
import { billGarden } from './bill-garden';
import { billPasture } from './bill-pasture';
import { CULL_PRICE, HOME_USE, SELL_SHARE, WORK_YEARS, usd } from './prices';

type AnyCond = AqCond | GardenCond | PastureCond;

const total = (rows: BillRow[] | SetupRow[]): number => rows.reduce((s: number, r: BillRow | SetupRow) => s + r[1], 0);
const real = (rows: BillRow[]): BillRow[] => rows.filter((r: BillRow) => r[1] > 0.005);

function billFor(res: SimResult, c: AnyCond, book: PriceBook): Bill {
  if (res.mode === 'aquarium') return billAquarium(res, c as AqCond, book);
  if (res.mode === 'garden') return billGarden(res, c as GardenCond, book);
  return billPasture(res, c as PastureCond, book);
}

/** Goods that share one appetite are valued dearest first: used at home at shop price, then sold. */
function valueGoods(goods: Goods[], years: number, book: PriceBook): BillRow[] {
  const room: Record<string, number> = {};
  const sale = (g: Goods, q: number): number => q * g.price * SELL_SHARE[g.kind];
  return goods.slice()
              .sort((a: Goods, b: Goods) => b.price - a.price)
              .map((g: Goods): BillRow => {
                if (book.value === 'shop') return [g.label, g.q * g.price];
                if (book.value !== 'home') return [g.label, sale(g, g.q)];
                room[g.kind] = room[g.kind] ?? HOME_USE[g.kind] * book.people * years;
                const home: number = Math.min(g.q, room[g.kind]);
                room[g.kind] -= home;
                return [g.label, home * g.price + sale(g, g.q - home)];
              });
}

/** A year of wear: everything in the setup list over its life, plus stock growing old. */
function wearPerYear(res: SimResult, setup: SetupRow[], book: PriceBook): number {
  const kit: number = sum(setup, (r: SetupRow) => (r[2] ? r[1] / r[2] : 0));
  if (res.mode !== 'pasture') return kit;
  const aging: Herd[] = res.groups.filter((g: Herd) => WORK_YEARS[g.sp.id]);
  const loss = (g: Herd): number => Math.max(0, book.p('buy.' + g.sp.id) - (CULL_PRICE[g.sp.id] || 0) * book.scale);
  return kit + sum(aging, (g: Herd) => (g.n0 * loss(g)) / WORK_YEARS[g.sp.id]);
}

export function ledger(res: SimResult, c: AnyCond, book: PriceBook): Ledger {
  const bill: Bill = billFor(res, c, book);
  const { n, years, hours }: Bill = bill;
  const months: number = res.mode === 'aquarium' ? n / 30.4 : n / 4.35;
  const weeksAt = (i: number): number => (res.mode === 'aquarium' ? (i + 1) / 7 : i + 1);
  const wearYear: number = wearPerYear(res, bill.setup, book);
  const rentYear: number = res.mode === 'pasture' ? book.rent * (c as PastureCond).area : 0;
  const costRows = (i: number): BillRow[] => [
    ...bill.runAt(i),
    ['Your labor', book.wage * hours * weeksAt(i)],
    ['Land rent', (rentYear * weeksAt(i)) / 52],
    ['Wear, aging stock and replacements', book.wear ? (wearYear * weeksAt(i)) / 52 : 0],
  ];
  const incomeRows = (i: number): BillRow[] => [...valueGoods(bill.goodsAt(i), years, book), ...bill.otherAt(i)];
  const run: BillRow[] = real(costRows(n - 1));
  let income: BillRow[] = real(incomeRows(n - 1));
  if (res.mode === 'garden' && income.length > 7) {
    income.sort((a: BillRow, b: BillRow) => b[1] - a[1]);
    income = [...income.slice(0, 6), ['Other crops', total(income.slice(6))]];
  }
  const setupTotal: number = total(bill.setup);
  const runTotal: number = total(run);
  const incomeTotal: number = total(income);
  const net: number = incomeTotal - runTotal - bill.lost;
  const unit: string[] = [...bill.unit];
  if (res.mode === 'garden' && bill.kg !== undefined && bill.kg > 0.1) {
    unit.unshift(`Your harvest cost ${usd(runTotal / bill.kg)} a kg to grow this season, `
               + `and is worth ${usd(incomeTotal / bill.kg)} a kg to you.`);
  }
  if (res.mode === 'aquarium') {
    const alive: number = sum(res.groups, (g: AqGroup) => (g.sp.kind === 'fish' ? g.n : 0));
    const perFish: string = alive ? `, or ${usd(runTotal / months / alive)} per fish` : '';
    unit.unshift(`About ${usd(runTotal / months)} a month to run${perFish}.`);
  }
  return {
    mode: res.mode,
    setup: bill.setup,
    run,
    income,
    unit,
    note: bill.note,
    lost: bill.lost,
    spent: Array.from({ length: n }, (_: unknown, i: number) => total(costRows(i))),
    earned: Array.from({ length: n }, (_: unknown, i: number) => total(incomeRows(i))),
    setupTotal,
    runTotal,
    incomeTotal,
    net,
    payback: net > 0 ? setupTotal / (net / Math.max(years, 0.1)) : null,
    months,
    years,
    hours,
    wearYear,
    kg: bill.kg,
    eggCost: bill.eggCost,
    eggEven: bill.eggEven,
    milkCost: bill.milkCost,
    meatCost: bill.meatCost,
  };
}
