 
import assert from 'node:assert/strict';

import { findingsPastureStatic } from '../../src/sim/findings';
import type { Finding } from '../../src/sim/types';
import type { Plan } from '../run';
import { bill, mean, preset, run, settings } from '../run';

const FARM = { fence: 'proof', shelter: 'barn', predators: 'low', storage: 'bins', paddocks: '8', stay: 4 };
const farm = (stock: Record<string, number>, cond: Record<string, any> = {}): Plan => ({ mode: 'pasture', cond: { ...FARM, ...cond }, stock });
const with_ = (p: Plan, cond: Record<string, any>): Plan => ({ ...p, cond: { ...p.cond, ...cond } });

describe('pasture', () => {

  describe('animals', () => {

    it('chicks do not lay', () => {
      const r = run({ ...farm({ hen: 12, rooster: 1 }), opts: { seed: 13 } });
      const weekly = r.series.eggs.map((v: number, i: number, a: number[]) => v - (a[i - 1] || 0));
      assert.ok(r.groups[0].born > 0);
      assert.ok(weekly[15] < weekly[13] * 1.1);
    });

    it('hens lay 150 to 260 eggs a year', () => {
      const eggs = mean((r) => r.metrics.totals.eggs / 12, farm({ hen: 12 }));
      assert.ok(eggs > 150 && eggs < 260, `${eggs} eggs`);
    });

    it('hives give 10 to 24 kg of honey a year', () => {
      const kg = mean((r) => r.metrics.totals.honey / 2, farm({ hive: 2 }));
      assert.ok(kg > 10 && kg < 24, `${kg} kg`);
    });

    it('rabbits can be sold, or kept until they overrun the hutch', () => {
      const left = (surplus: string): number => run(farm({ rabbit: 2 }, { surplus })).groups[0].n;
      assert.ok(left('sell') < 10);
      assert.ok(left('keep') > 60);
    });

    it('sows farrow', () => {
      assert.ok(run(farm({ pig: 2 })).groups[0].sold > 10);
    });

  });

  describe('land', () => {

    const sheep: Plan = preset('pasture', 'Set-stocked');

    it('rotation pays for sheep', () => {
      const rotated = with_(sheep, { paddocks: '8', stay: 4, vet: 'targeted', haycut: true });
      assert.ok(mean((r) => r.metrics.score, rotated) > mean((r) => r.metrics.score, sheep) + 3);
      assert.ok(mean((r) => r.metrics.totals.hay, rotated) < 0.6 * mean((r) => r.metrics.totals.hay, sheep));
    });

    it('no rain is worse for grazing land', () => {
      const health = (p: Plan): number => mean((r) => r.metrics.pastureHealth, p);
      assert.ok(health(with_(sheep, { rain: 0 })) < 0.5 * health(sheep));
    });

    it('blanket worming loses its power over six years, targeted keeps most of it', () => {
      const resistance = (vet: string): number => run({ ...farm({ sheep: 20, ram: 1 }, { area: 3, vet }), opts: { weeks: 312 } }).metrics.end.R;
      assert.ok(resistance('blanket') > 0.7);
      assert.ok(resistance('targeted') < 0.5);
    });

    it('one paddock all year with goats and sheep brings a worm warning', () => {
      const tips = (paddocks: string): Finding[] => findingsPastureStatic(settings(farm({}, { paddocks })), { goat: 4, sheep: 4 });
      const warns = (f: Finding): boolean => f.text.startsWith('Goats and sheep on the same ground');
      assert.ok(tips('1').some(warns));
      assert.ok(!tips('8').some(warns));
    });

  });

  describe('money', () => {

    it('eggs break even where feed cost equals egg value', () => {
      const even = bill(farm({ hen: 12 })).eggEven;
      const L = bill(farm({ hen: 12 }), { anchor: even, over: { eggs: 4 } });
      assert.ok(Math.abs((L.eggCost ?? 0) - 4) < 0.02);
    });

    it('milk the household cannot drink is not worth shop price', () => {
      const worth = (value: string): number => bill(farm({ dairycow: 2 }, { area: 4 }), { value }).incomeTotal;
      assert.ok(worth('home') < 0.7 * worth('shop'));
    });

    it('making hay costs money', () => {
      const L = bill(preset('pasture', 'First smallholding'));
      assert.ok(L.run.some((r) => r[0].startsWith('Mowing') && r[1] > 0));
    });

  });

});
