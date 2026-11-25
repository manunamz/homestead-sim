// runs a mode with its default settings, so a spec names only what it changes.
import { AQ_CONDITIONS, AQ_PRESETS } from '../src/data/aquarium';
import { GARDEN_CONDITIONS, GARDEN_PRESETS } from '../src/data/garden';
import { PASTURE_CONDITIONS, PASTURE_PRESETS } from '../src/data/pasture';
import { ledger } from '../src/money/ledger';
import type { MoneyChoices } from '../src/money/prices';
import { priceBook } from '../src/money/prices';
import type { Ledger } from '../src/money/types';
import { simulateAquarium } from '../src/sim/aquarium';
import { simulateGarden } from '../src/sim/garden';
import { simulatePasture } from '../src/sim/pasture';
import type { CondDef, Counts, Mode, Preset } from '../src/sim/types';

export interface RunOpts {
  plants?: Counts;
  weeks?: number;
  seed?: number;
}

export interface Plan {
  mode: Mode;
  cond: Record<string, any>;
  stock: Counts;
  opts?: RunOpts;
}

export const PRESETS: Record<Mode, Preset[]> = { aquarium: AQ_PRESETS, garden: GARDEN_PRESETS, pasture: PASTURE_PRESETS };
const DEFS: Record<Mode, CondDef[]> = { aquarium: AQ_CONDITIONS, garden: GARDEN_CONDITIONS, pasture: PASTURE_CONDITIONS };
const WEEKS: Record<Mode, number> = { aquarium: 26, garden: 30, pasture: 52 };

export const settings = (p: Plan): any => ({ ...Object.fromEntries(DEFS[p.mode].map((d) => [d.id, d.def])), ...p.cond });

export function run(p: Plan): any {
  const { plants = {}, weeks = WEEKS[p.mode], seed = 1 } = p.opts ?? {};
  const c = settings(p);
  if (p.mode === 'aquarium') return simulateAquarium(c, p.stock, plants, weeks, seed);
  if (p.mode === 'garden') return simulateGarden(c, p.stock, weeks, seed);
  return simulatePasture(c, p.stock, weeks, seed);
}

export function bill(p: Plan, money: MoneyChoices = {}): Ledger {
  return ledger(run(p), settings(p), priceBook(money));
}

/** The mean of a reading over a dozen seeds. */
export function mean(f: (r: any) => number, p: Plan): number {
  const n = 12;
  let s = 0;
  for (let i = 1; i <= n; i++) s += f(run({ ...p, opts: { ...p.opts, seed: i * 17 } }));
  return s / n;
}

export function preset(mode: Mode, name: string): Plan {
  const p = PRESETS[mode].find((x) => x.name.startsWith(name));
  if (!p) throw new Error(`no ${mode} preset starts with "${name}"`);
  return { mode, cond: p.cond, stock: p.stock, opts: { plants: p.plants } };
}
