import type { ByOption, PastureAnimal } from './types';
export const PASTURE_GRAIN: ByOption = {
  hen: 0.11,
  rooster: 0.11,
  duck: 0.15,
  goose: 0.08,
  turkey: 0.25,
  guinea: 0.07,
  quail: 0.025,
  broiler: 0.12,
  weaner: 2.4,
  pig: 2.2,
  rabbit: 0.12,
  petrabbit: 0.12,
  lgd: 0.6,
  barncat: 0.06,
  dairycow: 4,
  dairygoat: 0.5,
}; // kg bought feed per head per day
export const FENCE: Record<string, number[]> = {
  none: [0, 0, 0],
  basic: [0.2, 0.3, 0.1],
  electric: [0.35, 0.7, 0.4],
  proof: [0.8, 0.9, 0.7],
};
export const PRED: Record<string, number[]> = { low: [0.25, 0.04, 0], med: [0.5, 0.4, 0.1], high: [0.6, 0.7, 0.4] };
export const PRED_NAMES: string[] = ['fox, hawk or raccoon', 'coyote or loose dog', 'wolf, cougar or bear'];
export const CAPACITY: ByOption = { cool: 1.6, temperate: 2.0, humid: 2.6, arid: 0.4 };
export const WINTER: ByOption = { cool: -6, temperate: -2, humid: 8, arid: 6 };
export const ptag = (sp: PastureAnimal, t: string): boolean => sp.tags.includes(t);
// Grass mass measured to ground level (rising-plate convention): ~700 kg DM/ha of stubble and base is never grazed.
// Phase 1 below ~1500, phase 2 (fast leaf) 1500-3300, phase 3 (stemmy) above. Cattle cannot graze below ~1500, sheep below ~1100.
export const GRASS: Record<string, number> = { stub: 700, bare: 1100, p2: 1500, p3: 3300, cattle: 1500, sheep: 1100 };
export const pastureGrowth = (g: number, k: number, env: number): number => {
  const l: number = Math.max(0, g - GRASS.stub),
    lk: number = Math.max(1, k - GRASS.stub);
  return 0.068 * l * (1 - l / lk) * env + 6 * env;
}; // kg DM/ha/day, peaks near 65 at full conditions
// Share of the grass removed that actually gets eaten rather than trampled, fouled or left to rot: set stocking ~30-45%, intensive rotation ~70-75%
export const UTIL: ByOption = { 1: 0.45, 2: 0.55, 4: 0.65, 8: 0.72, 16: 0.75 };
