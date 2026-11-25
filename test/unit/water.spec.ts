import assert from 'node:assert/strict';

import { NOTES } from '../../src/data/notes';
import { freeAmmonia } from '../../src/sim/water';

const testToxic = (params: { ph: number, expd: number }) => () => {
  const actl: number = freeAmmonia(1, params.ph, 25);
  assert.ok(Math.abs(actl - params.expd) < 0.005, `toxic share was ${actl}`);
};

describe('water', () => {

  describe('toxic share of ammonia at 25 °C', () => {

    it('pH 7', testToxic({ ph: 7, expd: 0.006 }));

    it('pH 8.4', testToxic({ ph: 8.4, expd: 0.125 }));

  });

  it('the field note quotes the same shares', () => {
    const note = NOTES.aquarium.find((n) => n[0].startsWith('pH'));
    assert.match(note?.[1] ?? '', /0\.6%.*12%/);
  });

});
