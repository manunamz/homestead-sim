import assert from 'node:assert/strict';

import { CLIMATES } from '../../src/data/garden';
import { mean, run } from '../run';

describe('garden', () => {

  it('weeding changes the harvest', () => {
    const stock = { tomato: 4, carrot: 20, lettuce: 8 };
    const kg = (weeding: string): number => mean((r) => r.metrics.yieldTotal, { mode: 'garden', cond: { weeding, area: 8 }, stock });
    assert.ok(kg('none') < 0.7 * kg('weekly'));
  });

  it('each climate has its own typical rain', () => {
    assert.ok(CLIMATES.arid.rain < CLIMATES.temperate.rain / 2);
    assert.ok(CLIMATES.humid.rain > CLIMATES.temperate.rain);
  });

  it('flowers alone are at best mostly balanced', () => {
    assert.ok(run({ mode: 'garden', cond: {}, stock: { marigold: 3 } }).metrics.score < 80);
  });

});
