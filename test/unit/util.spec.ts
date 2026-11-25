import assert from 'node:assert/strict';

import { binom, clamp, mulberry32, plural, rangeGap } from '../../src/sim/util';

const testPlural = (params: { name: string, n: number, expd: string }) => () => {
  assert.equal(plural(params.name, params.n), params.expd);
};

const testGap = (params: { v: number, expd: number }) => () => {
  assert.equal(rangeGap([10, 20], params.v), params.expd);
};

describe('util', () => {

  describe('plural', () => {

    it('one', testPlural({ name: 'Hen', n: 1, expd: 'Hen' }));

    it('many', testPlural({ name: 'Hen', n: 2, expd: 'Hens' }));

    it('sh ending', testPlural({ name: 'Radish', n: 2, expd: 'Radishes' }));

    it('note in brackets is dropped', testPlural({ name: 'Donkey (guard)', n: 2, expd: 'Donkeys' }));

  });

  describe('rangeGap', () => {

    it('below', testGap({ v: 7, expd: 3 }));

    it('inside', testGap({ v: 15, expd: 0 }));

    it('above', testGap({ v: 26, expd: 6 }));

  });

  it('clamp keeps a value between its bounds', () => {
    assert.deepEqual([-1, 5, 11].map((v) => clamp(v, 0, 10)), [0, 5, 10]);
  });

  it('mulberry32 repeats for a seed', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  });

  it('binom stays between none and all', () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 200; i++) {
      const k = binom(100, 0.5, rng);
      assert.ok(k >= 0 && k <= 100);
    }
  });

});
