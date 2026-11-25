import { AQ_CONDITIONS, AQ_PRESETS } from '../data/aquarium';
import { GARDEN_CONDITIONS, GARDEN_PRESETS } from '../data/garden';
import { NOTES } from '../data/notes';
import { PASTURE_CONDITIONS, PASTURE_NOTES, PASTURE_PRESETS } from '../data/pasture';
import { MONEY_DEFAULTS, priceBook } from '../money/prices';
import { simulateAquarium } from '../sim/aquarium';
import { compatAquarium, compatGarden, compatPasture } from '../sim/compat';
import {
  findingsAquariumStatic,
  findingsGardenStatic,
  findingsPastureStatic,
} from '../sim/findings';
import { simulateGarden } from '../sim/garden';
import { AQ_A, AQ_P, GP, PA } from '../sim/lookup';
import { simulatePasture } from '../sim/pasture';
import { LS, SERIES, defaults } from './dom';

export const state = {
  mode: 'garden',
  cond: {
    aquarium: defaults(AQ_CONDITIONS),
    garden: defaults(GARDEN_CONDITIONS),
    pasture: defaults(PASTURE_CONDITIONS),
  },
  stock: { aquarium: {}, garden: {}, pasture: {} },
  plants: { aquarium: {} },
  order: { aquarium: [], garden: [], pasture: [] },
  weeks: { aquarium: 26, garden: 30, pasture: 52 },
  seed: 7,
  result: null,
  t: 0,
  playing: false,
  timer: null,
  speed: 2,
};
export const MODES = {
  aquarium: {
    conditions: AQ_CONDITIONS,
    presets: AQ_PRESETS,
    notes: NOTES.aquarium,
    species: id => AQ_A[id] || AQ_P[id],
    compat: compatAquarium,
    findings: c => findingsAquariumStatic(c, state.stock.aquarium, state.plants.aquarium),
    simulate: (c, w) =>
      simulateAquarium(c, state.stock.aquarium, state.plants.aquarium, w, state.seed),
    condTitle: 'Water and tank',
    rosterTitle: 'Stocking',
    empty: 'Nothing in the tank yet. Pick from below or load a preset.',
    clock0: 'Week 0 · Day 0',
    search: 'Search 137 species…',
    sub2: 'Average condition',
    sub3: 'Readings in range',
  },
  garden: {
    conditions: GARDEN_CONDITIONS,
    presets: GARDEN_PRESETS,
    notes: NOTES.garden,
    species: id => GP[id],
    compat: compatGarden,
    findings: c => findingsGardenStatic(c, state.stock.garden),
    simulate: (c, w) => simulateGarden(c, state.stock.garden, w, state.seed),
    condTitle: 'Site and soil',
    rosterTitle: 'Planting',
    empty: 'Nothing planted yet. Pick from below or load a preset.',
    clock0: 'Week 1',
    search: 'Search 57 plants…',
    sub2: 'Harvest vs potential',
    sub3: 'Readings in range',
  },
  pasture: {
    conditions: PASTURE_CONDITIONS,
    presets: PASTURE_PRESETS,
    notes: PASTURE_NOTES,
    species: id => PA[id],
    compat: compatPasture,
    findings: c => findingsPastureStatic(c, state.stock.pasture),
    simulate: (c, w) => simulatePasture(c, state.stock.pasture, w, state.seed),
    condTitle: 'Land and husbandry',
    rosterTitle: 'Livestock',
    empty: 'No animals yet. Pick from below or load a preset.',
    clock0: 'Week 1',
    search: 'Search 22 animals…',
    sub2: 'Products vs potential',
    sub3: 'Pasture in good state',
  },
};
export const MD = () => MODES[state.mode];
export const cur = () => state.cond[state.mode];
export const isAq = () => state.mode === 'aquarium';
export const isPa = () => state.mode === 'pasture';
export const speciesOf = id => MD().species(id);
export const colorFor = id => {
  const i = state.order[state.mode].indexOf(id);
  return i < 0 || i >= 8 ? 'var(--muted)' : `var(${SERIES[i]})`;
};
state.money = { ...MONEY_DEFAULTS, ...LS.get('money', {}) };
export const book = () => priceBook(state.money),
  P$ = v =>
    '$' + (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v));
state.simple = LS.get('simple', true);
