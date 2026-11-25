import assert from 'node:assert/strict';

import type { Ledger } from '../../src/money/types';
import type { Mode } from '../../src/sim/types';
import { PRESETS, bill, run } from '../run';

const testBills = (mode: Mode) => () => {
  PRESETS[mode].forEach((p) => {
    const L: Ledger = bill({ mode, cond: p.cond, stock: p.stock, opts: { plants: p.plants, seed: 5 } });
    const all = [L.net, L.setupTotal, L.hours, ...L.spent, ...L.earned];
    assert.ok(all.every(Number.isFinite), `${p.name}: a number is not finite`);
    assert.ok(Math.abs(L.spent[L.spent.length - 1] - L.runTotal) < 0.5, `${p.name}: chart and bill disagree on costs`);
    assert.ok(Math.abs(L.earned[L.earned.length - 1] - L.incomeTotal) < 0.5, `${p.name}: chart and bill disagree on income`);
  });
};

const testEmpty = (mode: Mode) => () => {
  assert.equal(run({ mode, cond: {}, stock: {} }).metrics.score, 0);
};

const testWeeks = (params: { mode: Mode, stock: Record<string, number>, expd: number }) => () => {
  assert.equal(run({ mode: params.mode, cond: {}, stock: params.stock }).series.week.length, params.expd);
};

describe('presets', () => {

  describe('the bill adds up', () => {

    it('aquarium', testBills('aquarium'));

    it('garden', testBills('garden'));

    it('pasture', testBills('pasture'));

  });

  describe('an empty system is not called stable', () => {

    it('aquarium', testEmpty('aquarium'));

    it('garden', testEmpty('garden'));

    it('pasture', testEmpty('pasture'));

  });

  describe('a run has the weeks asked for', () => {

    it('garden', testWeeks({ mode: 'garden', stock: { tomato: 2 }, expd: 30 }));

    it('pasture', testWeeks({ mode: 'pasture', stock: { hen: 3 }, expd: 52 }));

  });

  it('the same seed gives the same result', () => {
    const grass = (): number[] => run({ mode: 'pasture', cond: {}, stock: { sheep: 6 }, opts: { seed: 9 } }).series.grass;
    assert.deepEqual(grass(), grass());
  });

});
