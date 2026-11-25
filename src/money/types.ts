import type { SimResult } from '../sim/types';
/** Shapes for prices and the bill. */


/** One price: key, label, unit, default, and where the default came from. */
export type PriceRow = [string, string, string, number, string];

export interface MoneySettings {
  anchor: number;
  inflation: number;
  over: Record<string, number>;
  value: string;
  people: number;
  wage: number;
  rent: number;
  wear: boolean;
}

/** Some of the settings; the rest fall back to their defaults. */
export interface MoneyChoices {
  anchor?: number;
  inflation?: number;
  over?: Record<string, number>;
  value?: string;
  people?: number;
  wage?: number;
  rent?: number;
  wear?: boolean;
}

export interface PriceBook {
  anchor: number;
  inflation: number;
  over: Record<string, number>;
  value: string;
  people: number;
  wage: number;
  rent: number;
  wear: boolean;
  scale: number;
  p: (key: string) => number;
}

export interface Goods {
  label: string;
  kind: string;
  q: number;
  price: number;
}

/** A line on the bill: label and amount. */
export type BillRow = [string, number];

/** A setup line: label, amount, and the years it lasts (null for stock). */
export type SetupRow = [string, number, number | null];

export interface Ledger {
  mode: SimResult['mode'];
  setup: SetupRow[];
  run: BillRow[];
  income: BillRow[];
  unit: string[];
  note: string;
  lost: number;
  spent: number[];
  earned: number[];
  setupTotal: number;
  runTotal: number;
  incomeTotal: number;
  net: number;
  payback: number | null;
  months: number;
  years: number;
  hours: number;
  wearYear: number;
  kg?: number;
  eggCost?: number;
  eggEven?: number;
  milkCost?: number;
  meatCost?: number;
}
