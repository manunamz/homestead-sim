import type { GardenPlant, PestTaste } from './types';
// ===================== SIM ENGINE (pure, no DOM) =====================
// Fruit set: [coldest night, hottest day, hottest night] in °C outside which flowers drop or pollen fails (extension guidance).
export const FRUITSET: Record<string, number[]> = {
  tomato: [13, 32, 22],
  pepper: [15, 32, 24],
  eggplant: [16, 35, 26],
  watermelon: [15, 36, 26],
  bean: [10, 32, 24],
  bushbean: [10, 32, 24],
  pea: [2, 27, 20],
  squash: [12, 35, 24],
  zucchini: [12, 35, 24],
  cucumber: [12, 35, 24],
  melon: [15, 36, 26],
  corn: [10, 35, 26],
};
// Soil temperature (°C) a crop needs to germinate or root in; cool crops 5, most tender crops 12-16.
export const GERM = (sp: GardenPlant): number =>
  (({
    pea: 5,
    lettuce: 4,
    spinach: 4,
    radish: 5,
    arugula: 5,
    carrot: 7,
    onion: 7,
    beet: 8,
    chard: 8,
    potato: 8,
    corn: 12,
    tomato: 12,
    bean: 16,
    bushbean: 16,
    squash: 16,
    zucchini: 16,
    cucumber: 16,
    melon: 18,
    watermelon: 18,
    pepper: 16,
    eggplant: 18,
    basil: 16,
  }) as Record<string, number>)[sp.id] || (sp.frost < 0 ? 6 : 12);
export const DIRECT_SOWN = [
  'bean',
  'bushbean',
  'corn',
  'squash',
  'zucchini',
  'cucumber',
  'melon',
  'watermelon',
  'pea',
  'carrot',
  'radish',
  'arugula',
  'beet',
  'turnip',
  'spinach',
];
// Extra pest appetites: caterpillars (cabbage white, hornworm), flea beetles (seedlings), browsing by rabbits and deer
export const PEST2 = (sp: GardenPlant): PestTaste => {
  const o = {
    cat:
      sp.fam === 'brassica' ? 0.9 : sp.id === 'tomato' ? 0.4 : sp.fam === 'nightshade' ? 0.2 : 0.05,
    fb: ['radish', 'arugula', 'turnip', 'kohlrabi', 'eggplant'].includes(sp.id)
      ? 0.9
      : sp.fam === 'brassica'
        ? 0.5
        : sp.id === 'potato'
          ? 0.4
          : sp.fam === 'nightshade'
            ? 0.25
            : 0.05,
    browse: 0.4,
  };
  if (
    [
      'lettuce',
      'bean',
      'bushbean',
      'pea',
      'chard',
      'spinach',
      'beet',
      'strawberry',
      'sunflower',
      'kohlrabi',
      'turnip',
      'arugula',
    ].includes(sp.id)
  )
    o.browse = 0.85;
  else if (sp.fam === 'brassica') o.browse = 0.7;
  else if (sp.fam === 'allium' || sp.fam === 'nightshade') o.browse = 0.08;
  else if (
    sp.grp === 'Herbs' ||
    ['marigold', 'lavender', 'borage', 'calendula', 'nasturtium'].includes(sp.id)
  )
    o.browse = 0.1;
  else if (sp.fam === 'cucurbit') o.browse = 0.25;
  return o;
};
export const BER_CROPS = [
  'tomato',
  'pepper',
  'squash',
  'zucchini',
  'melon',
  'eggplant',
  'watermelon',
];
