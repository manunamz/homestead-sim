// Loads the data, the engines and the money code out of index.html so they can be tested in Node.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
const engine = scripts.split('// ===================== UI =====================')[0];
const names = ['simulateAquarium', 'simulateGarden', 'simulatePasture', 'AQ_CONDITIONS', 'GARDEN_CONDITIONS', 'PASTURE_CONDITIONS', 'AQ_PRESETS', 'GARDEN_PRESETS', 'PASTURE_PRESETS', 'NOTES', 'CLIMATES', 'freeAmmonia', 'PRICES', 'priceBook', 'ledger'];
const M = vm.runInNewContext(engine + `\n;({${names.map(n => `${n}:typeof ${n}==='undefined'?undefined:${n}`).join(',')}})`, { console, Math });
const defaults = defs => Object.fromEntries(defs.map(d => [d.id, d.def]));
const run = (mode, cond, stock, { plants = {}, weeks = { aquarium: 26, garden: 30, pasture: 52 }[mode], seed = 1 } = {}) => {
  const C = { aquarium: M.AQ_CONDITIONS, garden: M.GARDEN_CONDITIONS, pasture: M.PASTURE_CONDITIONS }[mode], c = { ...defaults(C), ...cond };
  const res = mode === 'aquarium' ? M.simulateAquarium(c, stock, plants, weeks, seed) : mode === 'garden' ? M.simulateGarden(c, stock, weeks, seed) : M.simulatePasture(c, stock, weeks, seed);
  res.cond = c; return res;
};
// mean of f(result) over n seeds
const mean = (f, args, n = 12) => { let s = 0; for (let i = 1; i <= n; i++) s += f(run(args[0], args[1], args[2], { ...args[3], seed: i * 17 })); return s / n; };
const preset = (mode, name) => { const p = { aquarium: M.AQ_PRESETS, garden: M.GARDEN_PRESETS, pasture: M.PASTURE_PRESETS }[mode].find(p => p.name.startsWith(name)); return [mode, p.cond, p.stock, { plants: p.plants }]; };
module.exports = { ...M, run, mean, preset, defaults };
