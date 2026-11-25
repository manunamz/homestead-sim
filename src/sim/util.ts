import type { Range, Rng } from './types';

interface Tagged {
  tags: string[];
}

interface Named {
  id: string;
}

export function mulberry32(seed: number): Rng {
  let a: number = seed >>> 0;
  return function (): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t: number = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const byId = <T extends Named>(arr: T[]): Record<string, T> => Object.fromEntries(arr.map((x: T) => [x.id, x]));
export const has = (sp: Tagged, t: string): boolean => sp.tags.includes(t);
export const rangeGap = (r: Range, v: number): number => (v < r[0] ? r[0] - v : v > r[1] ? v - r[1] : 0);
export const overlap = (a: Range, b: Range): number => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
export function binom(n: number, p: number, rng: Rng): number {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  if (n <= 80) {
    let k: number = 0;
    for (let i: number = 0; i < n; i++) if (rng() < p) k++;
    return k;
  }
  const m: number = n * p,
    sd: number = Math.sqrt(n * p * (1 - p));
  const z: number = Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(2 * Math.PI * rng());
  return clamp(Math.round(m + sd * z), 0, n);
}
export function plural(name: string, n: any): string {
  if (n === 1) return name;
  const base: string = name.replace(/\s*\(.*\)\s*$/, '');
  return base.endsWith('s')
        ? base
        : base.endsWith('sh') || base.endsWith('ch')
        ? base + 'es'
        : base + 's';
}
