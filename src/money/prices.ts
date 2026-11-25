import type { AqAnimal, ByOption } from '../sim/types';
import type { PriceBook } from './types';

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

interface Anchor {
  def: number;
  label: string;
  src: string;
}

// MONEY (pure, no DOM)
// Every price is a default that scales with one anchor, the shelf price of a 50 lb bag of layer feed. It is easy to look up and it moves with
// farm costs, so it stands in for local prices and inflation when nothing else is set. Any price can also be set on its own.
// src: a link where the default was checked (November 2026); 'estimate' means a rough US figure nobody has checked.
const ANCHOR: Anchor = {
  def: 24.49,
  label: '50 lb bag of layer feed',
  src: 'https://www.tractorsupply.com/tsc/brand/Purina/poultry-feed',
};
export const CROP_PRICE: ByOption = {
  tomato: 5,
  pepper: 7,
  eggplant: 5,
  cucumber: 3,
  zucchini: 3,
  squash: 2.5,
  pumpkin: 1.5,
  melon: 3,
  watermelon: 1.2,
  lettuce: 9,
  spinach: 11,
  arugula: 20,
  kale: 10,
  chard: 8,
  cabbage: 2.5,
  broccoli: 6,
  brussels: 7,
  kohlrabi: 5,
  turnip: 3,
  radish: 6,
  carrot: 3,
  beet: 4,
  onion: 2.5,
  garlic: 12,
  leek: 5,
  potato: 2,
  bean: 9,
  bushbean: 9,
  pea: 10,
  corn: 4,
  strawberry: 11,
  blueberry: 18,
  raspberry: 20,
  basil: 30,
  parsley: 25,
  cilantro: 25,
  dill: 25,
  chives: 30,
  mint: 25,
  rosemary: 30,
  thyme: 40,
  sage: 30,
  oregano: 35,
  lavender: 30,
};
const ANIMAL_PRICE: ByOption = {
  cow: 3000,
  dairycow: 3000,
  bull: 4500,
  sheep: 300,
  ram: 500,
  goat: 300,
  dairygoat: 450,
  alpaca: 1000,
  llama: 1000,
  horse: 3000,
  donkey: 800,
  mule: 1800,
  pig: 400,
  weaner: 110,
  hen: 30,
  rooster: 15,
  broiler: 4,
  quail: 6,
  duck: 20,
  goose: 45,
  turkey: 45,
  guinea: 20,
  petrabbit: 40,
  rabbit: 35,
  hive: 450,
  lgd: 1500,
  barncat: 0,
};
const YOUNG_PRICE: ByOption = {
  sheep: 200,
  goat: 170,
  dairygoat: 120,
  cow: 1930,
  dairycow: 400,
  hen: 10,
  rabbit: 15,
  pig: 100,
};
export const CULL_PRICE: ByOption = {
    cow: 1600,
    dairycow: 1600,
    bull: 2200,
    sheep: 110,
    ram: 130,
    goat: 120,
    dairygoat: 120,
    pig: 150,
  },
  WORK_YEARS: ByOption = {
    cow: 8,
    dairycow: 5,
    bull: 4,
    sheep: 6,
    ram: 4,
    goat: 7,
    dairygoat: 7,
    pig: 4,
    hen: 3,
    rooster: 3,
    duck: 4,
    goose: 10,
    quail: 1.5,
    horse: 18,
    donkey: 20,
    mule: 20,
    llama: 12,
    alpaca: 12,
    lgd: 8,
    hive: 4,
    rabbit: 3,
  };
export const TRANSPLANT: string[] = [
  'tomato',
  'pepper',
  'eggplant',
  'cabbage',
  'kale',
  'broccoli',
  'brussels',
  'kohlrabi',
  'basil',
  'rosemary',
  'thyme',
  'sage',
  'oregano',
  'lavender',
  'mint',
  'chives',
  'strawberry',
  'blueberry',
  'raspberry',
  'leek',
];
export const fishBase = (sp: AqAnimal): number =>
  (({
    discus: 65,
    betta: 15,
    axolotl: 45,
    koi: 40,
    angel: 12,
    crs: 8,
    amano: 4,
    cherry: 3,
    oto: 5,
    cory: 6,
    sterbai: 9,
    pleco: 25,
    bristlenose: 12,
  }) as Record<string, number>)[sp.id] ?? (sp.kind !== 'fish' ? 4 : sp.cm < 4 ? 3 : sp.cm < 8 ? 5 : sp.cm < 15 ? 12 : 35);
export const KG_PER_BAG: number = 22.68;
export const PRICES: [string, PriceRow[]][] = [
  [
    'Feed',
    [
      ['feed', 'Grain and pellets', 'kg', ANCHOR.def / KG_PER_BAG, ANCHOR.src],
      ['hay', 'Hay, bought in small bales', 'kg', 0.25, 'estimate'],
      ['petfood', 'Dog and cat food', 'kg', 2.4, 'estimate'],
      ['fishfood', 'Fish food', 'g', 0.0044 * 10, 'estimate'],
    ],
  ],
  [
    'Farm costs',
    [
      ['baling', 'Mowing and baling your own hay', 'kg', 0.08, 'estimate'],
      ['haysold', 'Spare hay, sold', 'kg', 0.143, 'https://farmingaround.com/markets/hay-prices/'],
      ['vet', 'Worming and vet, per grazing animal', 'year', 5, 'estimate'],
      ['dose', 'Dewormer dose', 'dose', 3, 'estimate'],
      ['eggcount', 'Egg-count test', 'test', 25, 'estimate'],
      ['minerals', 'Minerals, per grazing animal', 'year', 8, 'estimate'],
      ['bedding', 'Bedding, per cow-sized animal', 'year', 60, 'estimate'],
      ['farrier', 'Farrier, per horse', 'year', 320, 'estimate'],
      ['dogcare', 'Guardian dog care', 'year', 150, 'estimate'],
      ['catcare', 'Barn cat care', 'year', 60, 'estimate'],
      ['hivecare', 'Hive treatments and sugar', 'year', 60, 'estimate'],
      ['birdkill', 'Processing, per meat chicken', 'bird', 5, 'estimate'],
      ['pigkill', 'Processing, per pig', 'pig', 220, 'estimate'],
      ['traps', 'Rat traps', 'year', 40, 'estimate'],
      ['bait', 'Rat bait', 'year', 60, 'estimate'],
    ],
  ],
  [
    'House and garden',
    [
      [
        'kwh',
        'Electricity',
        'kWh',
        0.18,
        'https://www.utilitydive.com/news/customers-should-not-expect-electric-bill-relief-in-2026-the-cake-is-bake/810450/',
      ],
      ['water', 'Water', '1,000 L', 4, 'estimate'],
      ['seed', 'Seed packet', 'packet', 3.5, 'estimate'],
      ['transplant', 'Transplant', 'plant', 3.5, 'estimate'],
      ['perennial', 'Perennial plant', 'plant', 8, 'estimate'],
      ['compost', 'Compost (light dressing)', 'm²', 4, 'estimate'],
      ['mulch', 'Mulch', 'm²', 2.5, 'estimate'],
      ['build', 'Building and equipment, all of it', '× list', 1, 'estimate'],
    ],
  ],
  [
    'What you produce',
    [
      [
        'eggs',
        'Eggs, free-range',
        'dozen',
        4,
        'estimate; plain Grade A averaged $2.27 in September 2026, https://nowflation.com/eggs',
      ],
      ['quaileggs', 'Quail eggs', 'dozen', 1.2, 'estimate'],
      ['milk', 'Milk', 'L', 1.2, 'estimate'],
      ['meat', 'Chicken and pork', 'kg', 9, 'estimate'],
      ['wool', 'Wool and fibre', 'kg', 2, 'estimate'],
      ['honey', 'Honey', 'kg', 13, 'estimate'],
      ['fishyoung', 'Young fish traded in', 'fish', 0.5, 'estimate'],
    ],
  ],
  [
    'Livestock to buy',
    Object.entries(ANIMAL_PRICE).map(([k, v]) => [
      'buy.' + k,
      k,
      'head',
      v,
      k === 'cow'
        ? 'https://www.farmkeep.com/farm-guides/livestock/how-much-does-a-cow-cost-beef-dairy-price-guide'
        : 'estimate',
    ]),
  ],
  [
    'Young stock to sell',
    Object.entries(YOUNG_PRICE).map(([k, v]) => [
      'young.' + k,
      k,
      'head',
      v,
      k === 'cow' ? 'https://farmingaround.com/markets/feeder-cattle-prices/' : 'estimate',
    ]),
  ],
  [
    'Produce in the shop',
    Object.entries(CROP_PRICE).map(([k, v]) => ['crop.' + k, k, 'kg', v, 'estimate']),
  ],
];
const PRICE_DEF: Record<string, number> = Object.fromEntries(PRICES.flatMap(([, rows]) => rows.map(r => [r[0], r[3]])));
export const MONEY_DEFAULTS: MoneySettings = {
  anchor: ANCHOR.def,
  inflation: 0,
  over: {},
  value: 'home',
  people: 4,
  wage: 0,
  rent: 0,
  wear: false,
};
// scale: how far general prices sit from the defaults. A price the user typed is used as typed.
export function priceBook(m: MoneyChoices): PriceBook {
  const set: MoneySettings = { ...MONEY_DEFAULTS, ...m };
  const scale: number = (set.anchor / ANCHOR.def) * (1 + set.inflation / 100);
  const p = (k: string): number =>
    set.over[k] != null
      ? set.over[k]
      : k === 'feed'
        ? (set.anchor / KG_PER_BAG) * (1 + set.inflation / 100)
        : (PRICE_DEF[k] ?? 0) * scale;
  return { ...set, scale, p };
}
// What a household uses in a year, per person; the rest is worth only what it would sell for (a share of the shop price).
export const HOME_USE: ByOption = {
    eggs: 21,
    quaileggs: 5,
    milk: 110,
    meat: 60,
    honey: 2,
    wool: 1,
    veg: 110,
    fruit: 50,
    herbs: 1,
  },
  SELL_SHARE: ByOption = {
    eggs: 0.8,
    quaileggs: 0.8,
    milk: 0.35,
    meat: 0.65,
    honey: 0.8,
    wool: 1,
    veg: 0.5,
    fruit: 0.6,
    herbs: 0.3,
  };
export const usd = (n: number): string => {
  const a: number = Math.abs(n);
  return (n < 0 ? '−' : '') + '$' + (a < 10 ? a.toFixed(2) : Math.round(a).toLocaleString('en-US'));
};
