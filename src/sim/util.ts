// blossom-end rot: calcium cannot reach fruit when soil moisture swings
// === SIM START
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const byId = arr => Object.fromEntries(arr.map(x => [x.id, x]));
export const has = (sp, t) => sp.tags.includes(t);
export const rangeGap = (r, v) => (v < r[0] ? r[0] - v : v > r[1] ? v - r[1] : 0);
export const overlap = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
export function binom(n, p, rng) {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  if (n <= 80) {
    let k = 0;
    for (let i = 0; i < n; i++) if (rng() < p) k++;
    return k;
  }
  const m = n * p,
    sd = Math.sqrt(n * p * (1 - p));
  const z = Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(2 * Math.PI * rng());
  return clamp(Math.round(m + sd * z), 0, n);
}
export function plural(name, n) {
  if (n === 1) return name;
  const base = name.replace(/\s*\(.*\)\s*$/, '');
  return base.endsWith('s')
    ? base
    : base.endsWith('sh') || base.endsWith('ch')
      ? base + 'es'
      : base + 's';
}
