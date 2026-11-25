/** Shapes shared by the data, the three engines, the money code and the page. */

export type Mode = 'aquarium' | 'garden' | 'pasture';
export type Range = [number, number] | number[];
export type Rng = () => number;
/** Counts (or any number) keyed by species id. */
export type Counts = Record<string, number>;
export type CondValue = string | number | boolean;

// species

export interface AqAnimal {
  id: string;
  grp: string;
  name: string;
  kind: string;
  cm: number;
  bl: number;
  temp: Range;
  ph: Range;
  gh: Range;
  school: number;
  minL: number;
  tau: number;
  tags: string[];
  note: string;
}

export interface AqPlant {
  id: string;
  grp: string;
  name: string;
  light: 'low' | 'med' | 'high';
  rate: number;
  uptake: number;
  temp: Range;
  gh: Range;
  co2: number;
  tough: number;
  floating: boolean;
  cover: number;
  note: string;
  shade?: number;
}

export interface PlantPests {
  aphid: number;
  slug: number;
  fungal: number;
}

export interface GardenPlant {
  id: string;
  name: string;
  grp: string;
  water: number;
  frost: number;
  tOpt: Range;
  sun: number;
  h: number;
  area: number;
  n: number;
  ph: Range;
  mat: number;
  poll: number;
  yieldKg: number;
  pests: PlantPests;
  fam?: string;
  tags: string[];
  note: string;
  repel?: number;
  attractPoll?: number;
  attractBen?: number;
}

export interface Products {
  eggs?: number;
  milk?: number;
  wool?: number;
  honey?: number;
  meat?: number;
}

export interface PastureAnimal {
  id: string;
  grp: string;
  name: string;
  au: number;
  dm: number;
  social: number;
  cold: number;
  heat: number;
  vuln: number[];
  tags: string[];
  note: string;
  shelter?: boolean;
  prod?: Products;
  rainHater?: boolean;
  guard?: number[];
  lone?: boolean;
  coop?: boolean;
  alarm?: string;
}

// settings

export interface CondDef {
  id: string;
  label: string;
  hint: string;
  def: CondValue;
  type?: string;
  opts?: string[][];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface Preset {
  name: string;
  blurb: string;
  cond: Record<string, any>;
  stock: Counts;
  plants?: Counts;
}

export interface Climate {
  name: string;
  spring: number;
  peak: number;
  frostFree: number;
  rain: number;
  humidity: number;
  blurb: string;
}

export interface Soil {
  name: string;
  cap: number;
  drain: number;
  leach: number;
  blurb: string;
}

/** A value for each option of a select setting. */
export type ByOption = Record<string, number>;

export interface AqCond {
  volume: number;
  temp: number;
  ph: number;
  gh: number;
  kh: number;
  light: number;
  filter: string;
  wc: number;
  feed: string;
  cycled: boolean;
  co2: boolean;
  airstone: boolean;
  tapNO3: number;
  tapTreat: string;
  scenario: string;
  quarantine: boolean;
  ichSeed?: number;
  lid?: boolean;
}

export interface GardenCond {
  area: number;
  climate: string;
  rain: number;
  tempShift: number;
  humidity: string;
  cloud: string;
  scenario: string;
  planting: string;
  bed: string;
  wildlife: string;
  cover: string;
  irrigation: string;
  sun: number;
  soil: string;
  ph: number;
  compost: string;
  mulch: boolean;
  weeding: string;
  pest: string;
  habitat: string;
}

export interface PastureCond {
  area: number;
  climate: string;
  rain: number;
  tempShift: number;
  humidity: string;
  cloud: string;
  scenario: string;
  fence: string;
  shelter: string;
  feed: string;
  storage: string;
  rodents: string;
  ratStart: string;
  water: string;
  predators: string;
  paddocks: string;
  layout: string;
  stay: number;
  haycut: boolean;
  browse: boolean;
  birthing: string;
  surplus: string;
  clover: string;
  coopSpace: string;
  vet: string;
}

// results

/** What the scene needs to act an event out. */
export interface Fx {
  fx: string;
  sp?: string;
  pred?: string;
  n?: number;
  c?: number;
  how?: string;
}

export interface SimEvent {
  week: number;
  day?: number;
  type: string;
  text: string;
  fx?: Fx;
}

export interface Finding {
  sev: string;
  text: string;
  lesson: string;
  dyn?: boolean;
}

export interface Compat {
  cls: string;
  why: string;
}

export interface AqGroup {
  sp: AqAnimal;
  n: number;
  n0: number;
  h: number;
  size: number;
  top: string;
  deaths: Counts;
  eaten: number;
  born: number;
  stress: number;
  stressMap?: Counts;
  gone?: boolean;
}

export interface AqStand {
  sp: AqPlant;
  count: number;
  B: number;
}

export interface AqSeries {
  day: number[];
  nh3: number[];
  fnh3: number[];
  no2: number[];
  no3: number[];
  o2: number[];
  algae: number[];
  ph: number[];
  bact: number[];
  disease: number[];
  kh: number[];
  ich: number[];
  eaten: number[];
  temp: number[];
  feed: number[];
  pop: Record<string, number[]>;
  health: Record<string, number[]>;
  plantB: Record<string, number[]>;
}

export interface AqMetrics {
  empty: boolean;
  extinct: string[];
  survival: number;
  health: number;
  stability: number;
  roles: Record<string, boolean>;
  roleScore: number;
  thriving: number;
  score: number;
  okDays: Counts;
  days: number;
  peak: Counts;
  end: Counts;
  capUnits: number;
  TB0: number;
  ichCarried: boolean;
  eatenFrac: number;
  peakDay: Counts;
}

export interface AqResult {
  mode: 'aquarium';
  series: AqSeries;
  events: SimEvent[];
  groups: AqGroup[];
  stands: AqStand[];
  metrics: AqMetrics;
}

export interface PestTaste {
  cat: number;
  fb: number;
  browse: number;
}

export interface GardenStand {
  sp: GardenPlant;
  n: number;
  n0: number;
  B: number;
  H: number;
  Y: number;
  area: number;
  bolted: boolean;
  top: string;
  lost: Counts;
  harvestLogged: boolean;
  p2: PestTaste;
  germ: number;
  succ: number;
  pf2: number;
  lastY?: number;
  sowW?: number;
  hw?: number;
  ber?: number;
  gone?: boolean;
  goneWeek?: number;
}

export interface GardenSeries {
  week: number[];
  yield: number[];
  temp: number[];
  tmin: number[];
  rain: number[];
  moisture: number[];
  swing: number[];
  water: number[];
  soilT: number[];
  caterpillars: number[];
  fleabeetles: number[];
  nitrogen: number[];
  pollinators: number[];
  beneficials: number[];
  aphids: number[];
  slugs: number[];
  fungal: number[];
  weeds: number[];
  harvest: Record<string, number[]>;
  health: Record<string, number[]>;
  biomass: Record<string, number[]>;
  alive: Record<string, number[]>;
}

export interface GardenMetrics {
  empty: boolean;
  noCrops: boolean;
  plan: string;
  extinct: string[];
  survival: number;
  yieldFrac: number;
  yieldTotal: number;
  potential: number;
  stability: number;
  roles: Record<string, boolean>;
  roleScore: number;
  health: number;
  score: number;
  okWeeks: Counts;
  weeks: number;
  end: Counts;
}

export interface GardenResult {
  mode: 'garden';
  series: GardenSeries;
  events: SimEvent[];
  plants: GardenStand[];
  metrics: GardenMetrics;
}

export interface Herd {
  sp: PastureAnimal;
  n: number;
  n0: number;
  h: number;
  lost: Counts;
  born: number;
  top: string;
  prod: Products;
  young: number;
  bcs: number;
  lastBirth: number | null;
  stressMap?: Counts;
  hatch?: number;
  chicks?: number;
  litters?: number[][];
  sold?: number;
  batches?: number;
  gone?: boolean;
  goneWeek?: number;
}

export interface PastureSeries {
  week: number[];
  temp: number[];
  tmin: number[];
  rain: number[];
  grass: number[];
  paddocks: number[][];
  occupied: number[];
  larvae: number[];
  larvaeFarm: number[];
  moisture: number[];
  parasites: number[];
  disease: number[];
  efficacy: number[];
  growth: number[];
  quality: number[];
  eggs: number[];
  milk: number[];
  wool: number[];
  honey: number[];
  losses: number[];
  attack: number[];
  util: number[];
  moves: number[];
  meat: number[];
  hay: number[];
  grain: number[];
  pet: number[];
  hayMade: number[];
  hayStore: number[];
  eggsBy: Counts[];
  doses: number[];
  rodents: number[];
  ratFeed: number[];
  caught: number[];
  alive: Record<string, number[]>;
  health: Record<string, number[]>;
  bcs: Record<string, number[]>;
  sold: Record<string, number[]>;
  batches: Record<string, number[]>;
}

export interface PastureMetrics {
  empty: boolean;
  extinct: string[];
  survival: number;
  health: number;
  pastureHealth: number;
  stability: number;
  output: number;
  totals: Record<string, any>;
  potential: Counts;
  lossBy: Counts;
  lossFrac: number;
  roles: Record<string, boolean>;
  roleScore: number;
  score: number;
  weeks: number;
  layout: string;
  end: Counts;
  stockingRatio: number;
  paddocks: number;
  stay: number;
  moves: number;
  avgRest: number;
  ownFeed: number;
  phase2Weeks: number;
  hayCuts: number;
  hayStore: number;
  K0: number;
  BW: number | undefined;
  bcs: Counts;
  utilisation: number;
}

export interface PastureResult {
  mode: 'pasture';
  series: PastureSeries;
  events: SimEvent[];
  groups: Herd[];
  metrics: PastureMetrics;
}

export type SimResult = AqResult | GardenResult | PastureResult;
