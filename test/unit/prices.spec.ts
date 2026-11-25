import assert from 'node:assert/strict';

import type { MoneyChoices } from '../../src/money/prices';
import { priceBook } from '../../src/money/prices';

// how a price moves against its default
const testRatio = (params: { money: MoneyChoices, key: string, expd: number }) => () => {
  const actl: number = priceBook(params.money).p(params.key) / priceBook({}).p(params.key);
  assert.ok(Math.abs(actl - params.expd) < 1e-9, `${params.key} moved by ${actl}`);
};

describe('prices', () => {

  describe('the feed bag scales every price', () => {

    it('feed', testRatio({ money: { anchor: 48.98 }, key: 'feed', expd: 2 }));

    it('livestock', testRatio({ money: { anchor: 48.98 }, key: 'buy.cow', expd: 2 }));

    it('produce', testRatio({ money: { anchor: 12.245 }, key: 'crop.tomato', expd: 0.5 }));

    it('inflation', testRatio({ money: { inflation: 10 }, key: 'eggs', expd: 1.1 }));

  });

  it('a price set by hand stays as typed', () => {
    assert.equal(priceBook({ anchor: 50, over: { hay: 0.3 } }).p('hay'), 0.3);
  });

  it('quail eggs are worth less than hen eggs', () => {
    const { p } = priceBook({});
    assert.ok(p('quaileggs') < 0.5 * p('eggs'));
  });

});
