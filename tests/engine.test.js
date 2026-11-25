// Run with: node --test tests/engine.test.js
const test = require('node:test'), assert = require('node:assert');
const T = require('./load.js');
const tank = { volume: 100, temp: 25, ph: 7.4, gh: 8, kh: 5, wc: 25 };
const farm = { fence: 'proof', shelter: 'barn', predators: 'low', storage: 'bins', paddocks: '8', stay: 4 };
const bill = (mode, cond, stock, opt, set) => { const r = T.run(mode, cond, stock, opt); return T.ledger(r, r.cond, T.priceBook(set)); };

test('every preset runs, balances its bill and gives finite numbers', () => {
  for (const [mode, list] of [['aquarium', T.AQ_PRESETS], ['garden', T.GARDEN_PRESETS], ['pasture', T.PASTURE_PRESETS]]) for (const p of list) {
    const L = bill(mode, p.cond, p.stock, { plants: p.plants, seed: 5 });
    assert.ok([L.net, L.setupTotal, L.hours, ...L.spent, ...L.earned].every(Number.isFinite), p.name);
    assert.ok(Math.abs(L.spent.at(-1) - L.runTotal) < 0.5, `${p.name}: chart and bill disagree on costs`);
    assert.ok(Math.abs(L.earned.at(-1) - L.incomeTotal) < 0.5, `${p.name}: chart and bill disagree on income`);
  }
});
test('an empty system is not called stable', () => { for (const m of ['aquarium', 'garden', 'pasture']) assert.equal(T.run(m, {}, {}).metrics.score, 0); });
test('flowers alone are at best mostly balanced', () => assert.ok(T.run('garden', {}, { marigold: 3 }).metrics.score < 80));
test('a run has exactly the weeks asked for', () => { assert.equal(T.run('pasture', farm, { hen: 3 }).series.week.length, 52); assert.equal(T.run('garden', {}, { tomato: 2 }).series.week.length, 30); });
test('same seed, same result', () => assert.deepEqual(T.run('pasture', farm, { sheep: 6 }, { seed: 9 }).series.grass, T.run('pasture', farm, { sheep: 6 }, { seed: 9 }).series.grass));

test('cycling a tank first matters', () => {
  const s = { neon: 10, cory: 6 }, score = cycled => T.mean(r => r.metrics.score, ['aquarium', { ...tank, cycled }, s]);
  assert.ok(score(true) > 85); assert.ok(score(false) < score(true) - 20);
});
test('nitrate builds up without water changes', () => {
  const end = wc => T.run('aquarium', { ...tank, kh: 12, cycled: true, wc }, { neon: 10, cory: 6 }).metrics.end.no3;
  assert.ok(end(0) > 40); assert.ok(end(0) > end(10)); assert.ok(end(10) > end(50));
});
test('nitrogen is conserved as it changes form (dark tank, no plants, no water changes)', () => {
  const r = T.run('aquarium', { ...tank, kh: 20, cycled: true, wc: 0, light: 0 }, { neon: 20 }); assert.ok(r.groups[0].n === 20);
  const waste = r.series.feed.reduce((a, b) => a + b, 0) / 100, ratio = (r.metrics.end.no3 - 5) / waste; assert.ok(ratio > 2.9 && ratio < 3.9, `nitrate per mg of ammonia was ${ratio}`);
});
test('rinsing the filter under the tap causes a nitrite spike', () => { const p = sc => T.run('aquarium', { ...tank, cycled: true, scenario: sc }, { neon: 20, cory: 10 }).metrics.peak.no2; assert.ok(p('rinsed') > 1 && p('none') < 0.3); });
test('a crowded guppy tank recovers instead of going extinct', () => assert.ok(T.run('aquarium', { ...tank, gh: 10, cycled: true }, { guppy: 6 }, { plants: { hornwort: 4 }, weeks: 52, seed: 3 }).groups[0].n > 0));
test('the toxic ammonia note matches the formula', () => { assert.ok(Math.abs(T.freeAmmonia(1, 7, 25) - 0.006) < 0.001); assert.ok(Math.abs(T.freeAmmonia(1, 8.4, 25) - 0.12) < 0.01); assert.match(T.NOTES.aquarium.find(n => n[0].startsWith('pH'))[1], /0\.6%.*12%/); });

test('weeding changes the harvest', () => { const y = weeding => T.mean(r => r.metrics.yieldTotal, ['garden', { weeding, area: 8 }, { tomato: 4, carrot: 20, lettuce: 8 }]); assert.ok(y('none') < 0.7 * y('weekly')); });
test('each climate has its own typical rain', () => assert.ok(T.CLIMATES.arid.rain < T.CLIMATES.temperate.rain / 2 && T.CLIMATES.humid.rain > T.CLIMATES.temperate.rain));

test('chicks do not lay', () => { const r = T.run('pasture', farm, { hen: 12, rooster: 1 }, { seed: 13 }); const e = r.series.eggs.map((v, i, a) => v - (a[i - 1] || 0)); assert.ok(r.groups[0].born > 0); assert.ok(e[15] < e[13] * 1.1); });
test('hens lay 150 to 260 eggs, hives give 10 to 24 kg', () => { const e = T.mean(r => r.metrics.totals.eggs / 12, ['pasture', farm, { hen: 12 }]), h = T.mean(r => r.metrics.totals.honey / 2, ['pasture', farm, { hive: 2 }]); assert.ok(e > 150 && e < 260, e); assert.ok(h > 10 && h < 24, h); });
test('rabbits can be sold, or kept until they overrun the hutch', () => { const n = surplus => T.run('pasture', { ...farm, surplus }, { rabbit: 2 }).groups[0].n; assert.ok(n('sell') < 10); assert.ok(n('keep') > 60); });
test('sows farrow', () => assert.ok(T.run('pasture', farm, { pig: 2 }).groups[0].sold > 10));
test('rotation pays for sheep', () => { const p = T.preset('pasture', 'Set-stocked'), rot = [p[0], { ...p[1], paddocks: '8', stay: 4, vet: 'targeted', haycut: true }, p[2]]; assert.ok(T.mean(r => r.metrics.score, rot) > T.mean(r => r.metrics.score, p) + 3); assert.ok(T.mean(r => r.metrics.totals.hay, rot) < 0.6 * T.mean(r => r.metrics.totals.hay, p)); });
test('no rain is worse for grazing land', () => { const p = T.preset('pasture', 'Set-stocked'); assert.ok(T.mean(r => r.metrics.pastureHealth, [p[0], { ...p[1], rain: 0 }, p[2]]) < 0.5 * T.mean(r => r.metrics.pastureHealth, p)); });
test('blanket worming loses its power over six years, targeted keeps most of it', () => { const e = vet => T.run('pasture', { ...farm, area: 3, vet }, { sheep: 20, ram: 1 }, { weeks: 312 }).metrics.end.R; assert.ok(e('blanket') > 0.7); assert.ok(e('targeted') < 0.5); });

test('the feed bag scales every price that is not set by hand', () => {
  const a = T.priceBook({}), b = T.priceBook({ anchor: a.anchor * 2, over: { hay: 0.3 } });
  assert.ok(Math.abs(b.p('feed') / a.p('feed') - 2) < 1e-9); assert.ok(Math.abs(b.p('buy.cow') / a.p('buy.cow') - 2) < 1e-9); assert.equal(b.p('hay'), 0.3);
  assert.ok(Math.abs(T.priceBook({ inflation: 10 }).p('eggs') / a.p('eggs') - 1.1) < 1e-9);
});
test('the egg break-even price is where feed cost equals egg value', () => { const L = bill('pasture', farm, { hen: 12 }), M = bill('pasture', farm, { hen: 12 }, {}, { anchor: L.eggEven, over: { eggs: 4 } }); assert.ok(Math.abs(M.eggCost - 4) < 0.02); });
test('milk beyond what the household drinks is not worth shop price', () => { const v = value => bill('pasture', { ...farm, area: 4 }, { dairycow: 2 }, {}, { value }).incomeTotal; assert.ok(v('home') < 0.7 * v('shop')); });
test('quail eggs are worth less than hen eggs', () => assert.ok(T.priceBook({}).p('quaileggs') < 0.5 * T.priceBook({}).p('eggs')));
test('making hay costs money', () => { const p = T.preset('pasture', 'First smallholding'); assert.ok(bill(...p.slice(0, 3)).run.some(r => r[0].startsWith('Mowing') && r[1] > 0)); });
