import { AQ_CONDITIONS, AQ_PRESETS } from './data/aquarium';
import { GARDEN_CONDITIONS, GARDEN_PRESETS } from './data/garden';
import { PASTURE_CONDITIONS, PASTURE_PRESETS } from './data/pasture';
import { Scene3D } from './scene/index';
import { $, defaults } from './ui/dom';
import { setMode } from './ui/mode';
import { MD, MODES, state } from './ui/state';
import { wire } from './ui/wire';

wire();

// boot
function start(data: any): void {
  if (data && data.cond) {
    Object.assign(state, {
      cond: data.cond,
      stock: data.stock,
      plants: data.plants,
      order: data.order,
      weeks: data.weeks,
      seed: data.seed,
    });
  }
  Scene3D.init();
  const h: string = location.hash.replace('#', '');
  const mode: any = MODES[h] ? h : (data && data.mode) || 'garden';
  if (!state.cond.pasture) state.cond.pasture = defaults(PASTURE_CONDITIONS);
  if (!state.stock.pasture) state.stock.pasture = {};
  if (!state.order.pasture) state.order.pasture = [];
  if (!state.weeks.pasture) state.weeks.pasture = 52;
  if (!Object.keys(state.stock.aquarium).length && !Object.keys(state.stock.garden).length) {
    // seed both modes with their first preset so the page opens working
    state.cond.aquarium = { ...defaults(AQ_CONDITIONS), ...AQ_PRESETS[0].cond };
    state.stock.aquarium = { ...AQ_PRESETS[0].stock };
    state.plants.aquarium = { ...AQ_PRESETS[0].plants };
    state.order.aquarium = [
      ...Object.keys(AQ_PRESETS[0].stock),
      ...Object.keys(AQ_PRESETS[0].plants ?? {}),
    ];
    state.cond.garden = { ...defaults(GARDEN_CONDITIONS), ...GARDEN_PRESETS[0].cond };
    state.stock.garden = { ...GARDEN_PRESETS[0].stock };
    state.order.garden = [...Object.keys(GARDEN_PRESETS[0].stock)];
    state.cond.pasture = { ...defaults(PASTURE_CONDITIONS), ...PASTURE_PRESETS[0].cond };
    state.stock.pasture = { ...PASTURE_PRESETS[0].stock };
    state.order.pasture = [...Object.keys(PASTURE_PRESETS[0].stock)];
  }
  setMode(mode);
  const pi: any = MD().presets.findIndex(
    (p: any) => JSON.stringify(p.stock) === JSON.stringify((state.stock as any)[mode]),
  );
  if (pi >= 0) {
    $('#preset').value = String(pi);
    $('#preset-blurb').textContent = MD().presets[pi].blurb;
  }
}
try {
  (window as any).claude?.hot?.snapshot?.(() => ({
    mode: state.mode,
    cond: state.cond,
    stock: state.stock,
    plants: state.plants,
    order: state.order,
    weeks: state.weeks,
    seed: state.seed,
  }));
} catch (err) {
  console.warn('the page cannot keep its state through an update', err);
}
if ((window as any).claude?.hot?.ready) (window as any).claude.hot.ready(start);
else start((window as any).claude?.hot?.data);
