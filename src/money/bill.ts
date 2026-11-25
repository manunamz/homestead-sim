/** The parts of a bill that each mode fills in, and the helpers they share. */

import type { BillRow, Goods, SetupRow } from './types';

export interface Bill {
  n: number;
  years: number;
  hours: number;
  lost: number;
  note: string;
  setup: SetupRow[];
  unit: string[];
  runAt: (i: number) => BillRow[];
  goodsAt: (i: number) => Goods[];
  otherAt: (i: number) => BillRow[];
  kg?: number;
  eggCost?: number;
  eggEven?: number;
  milkCost?: number;
  meatCost?: number;
}

export const emptyBill = (): Bill => ({
  n: 0, years: 0, hours: 0, lost: 0, note: '', setup: [], unit: [],
  runAt: (): BillRow[] => [],
  goodsAt: (): Goods[] => [],
  otherAt: (): BillRow[] => [],
});

export const sum = <T>(a: T[], f: (x: T) => number): number => a.reduce((s: number, x: T) => s + f(x), 0);

/** Adds a setup line and the years it lasts (null for stock); a line worth nothing is left out. */
export function addSetup(bill: Bill, label: string, v: number, years: number | null): void {
  if (v > 0.005) bill.setup.push([label, v, years]);
}
