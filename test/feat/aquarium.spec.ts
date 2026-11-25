 
import assert from 'node:assert/strict';

import { mean, run } from '../run';

const TANK = { volume: 100, temp: 25, ph: 7.4, gh: 8, kh: 5, wc: 25 };
const SCHOOL = { neon: 10, cory: 6 };

describe('aquarium', () => {

  it('cycling a tank first matters', () => {
    const score = (cycled: boolean): number => mean((r) => r.metrics.score, { mode: 'aquarium', cond: { ...TANK, cycled }, stock: SCHOOL });
    assert.ok(score(true) > 85);
    assert.ok(score(false) < score(true) - 20);
  });

  it('nitrate builds up without water changes', () => {
    const cond = { ...TANK, kh: 12, cycled: true };
    const end = (wc: number): number => run({ mode: 'aquarium', cond: { ...cond, wc }, stock: SCHOOL }).metrics.end.no3;
    assert.ok(end(0) > 40);
    assert.ok(end(0) > end(10));
    assert.ok(end(10) > end(50));
  });

  it('nitrogen is conserved as it changes form', () => {
    // a dark tank with no plants and no water changes, so nitrate has nowhere to go
    const cond = { ...TANK, kh: 20, cycled: true, wc: 0, light: 0 };
    const r = run({ mode: 'aquarium', cond, stock: { neon: 20 } });
    const waste = r.series.feed.reduce((a: number, b: number) => a + b, 0) / TANK.volume;
    const ratio = (r.metrics.end.no3 - 5) / waste;
    assert.ok(ratio > 2.9 && ratio < 3.9, `nitrate per mg of ammonia was ${ratio}`);
  });

  it('rinsing the filter under the tap causes a nitrite spike', () => {
    const cond = { ...TANK, cycled: true };
    const peak = (scenario: string): number => run({ mode: 'aquarium', cond: { ...cond, scenario }, stock: { neon: 20, cory: 10 } }).metrics.peak.no2;
    assert.ok(peak('none') < 0.3);
    assert.ok(peak('rinsed') > 1);
  });

  it('a crowded guppy tank recovers instead of going extinct', () => {
    const cond = { ...TANK, gh: 10, cycled: true };
    const r = run({ mode: 'aquarium', cond, stock: { guppy: 6 }, opts: { plants: { hornwort: 4 }, weeks: 52, seed: 3 } });
    assert.ok(r.groups[0].n > 0);
  });

});
