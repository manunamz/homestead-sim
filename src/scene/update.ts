import { fxKeep, fxTick } from './effect-acts';
import { paintSky } from './landscape';
import { render } from './loop';
import { updatePasture } from './pasture';
import { applySeason, seasonAt } from './season';
import { col, fish, plantMeshes, speciesMat, stage } from './stage';
import { isDark } from './theme';
import { AQ_A, GP } from '../sim/lookup';
import { clamp } from '../sim/util';
import { $, el } from '../ui/dom';
import { colorFor, state } from '../ui/state';

// UPDATE
export function update(): void {
  if (!stage.scene) return;
  const res: any = state.result,
    t: any = state.t;
  if (!res) {
    render();
    return;
  }
  const S: any = res.series;
  fxTick();
  if (stage.mode === 'pasture') {
    updatePasture();
    fxKeep();
    render();
    return;
  }
  if (stage.mode === 'aquarium') {
    const alg: number = S.algae[t] / 100,
      nh: number = clamp(S.nh3[t] / 3, 0, 1),
      no3: number = clamp(S.no3[t] / 120, 0, 1);
    const c: any = col('#2f86b0').lerp(col('#4caa3a'), alg * 0.85)
                                 .lerp(col('#d9dccc'), nh * 0.6)
                                 .lerp(col('#a08a3a'), no3 * 0.4);
    stage.water.material.color = c;
    stage.water.material.opacity = 0.14 + alg * 0.4 + nh * 0.35;
    if (stage.glassMesh) {
      stage.glassMesh.material.color.copy(
        col('#cfe9f2').lerp(col('#5f9a3a'), clamp((alg - 0.2) * 1.4, 0, 0.9)),
      );
      stage.glassMesh.material.opacity = 0.1 + clamp(alg - 0.25, 0, 0.6) * 0.5;
    }
    if (stage.gravel)
      stage.gravel.material.color.copy(
        col('#ffffff').lerp(col('#7f9a5a'), clamp(alg - 0.2, 0, 0.7) * 0.8),
      );
    const light: any = state.cond.aquarium.light;
    stage.sun.intensity = 0.45;
    stage.hemi.intensity = 0.35;
    const lk: number = light > 0 ? light / 14 : 0;
    if (stage.hood && stage.hood.userData.lamp)
      stage.hood.userData.lamp.intensity = light > 0 ? 0.7 + lk * 1.6 : 0;
    if (stage.particles.caustics)
      stage.particles.caustics.material.opacity = light > 0 ? 0.1 + lk * 0.22 : 0;
    if (stage.particles.shafts)
      stage.particles.shafts.forEach((sh: any) => (sh.userData.base = light > 0 ? 0.03 + lk * 0.07 : 0));
    if (stage.hood) stage.hood.userData.strip.material.color.setScalar(light > 0 ? 1 : 0.15);
    plantMeshes.forEach(g => {
      const B: any = S.plantB[g.userData.id] ? S.plantB[g.userData.id][t] : 0.3;
      g.scale.setScalar((0.2 + B * 0.8) * g.userData.sc * 1.25);
    });
    Object.entries(speciesMat).forEach(([k, m]) => {
      if (k.startsWith('p:')) {
        const B: any = S.plantB[k.slice(2)] ? S.plantB[k.slice(2)][t] : 1;
        m.color = col('#ffffff').lerp(col('#a08a50'), B < 0.15 ? 0.7 : 0);
      }
    });
    const counts: Record<string, any> = {};
    fish.forEach(f => {
      const id: any = f.userData.id;
      const alive: any = S.pop[id] ? S.pop[id][t] : 0;
      counts[id] = alive;
      f.visible = f.userData.i < Math.min(alive, 24);
      const h: any = S.health[id] ? S.health[id][t] : 1;
      f.traverse((m: any) => {
        if (m.material && m.material.color) {
          if (!m.userData.base) m.userData.base = m.material.color.clone();
          m.material.color.copy(m.userData.base).lerp(col('#7a7a7a'), (1 - h) * 0.7);
        }
      });
    });
    $('#scene-labels').replaceChildren(
      ...Object.entries(counts).map(([id, n]) =>
        el('span', {}, el('i', { style: `background:${colorFor(id)}` }), `${AQ_A[id].name} ${n}`),
      ),
      ...(Object.keys(S.plantB).length
        ? [
          el(
            'span',
            {},
            el('i', { style: 'background:#4caa3a' }),
            `${Object.keys(S.plantB).length} plant ${Object.keys(S.plantB).length === 1 ? 'kind' : 'kinds'}`,
          ),
        ]
        : []),
    );
  } else {
    const Mo: any = S.moisture[t],
      rain: any = S.rain[t];
    const dry: any = col(state.cond.garden.mulch ? '#d6b57c' : '#8a6a48');
    stage.soil.material.color = col('#ffffff').lerp(
      col('#8a7a6a'),
      (clamp(Mo, 0, 1.2) / 1.2) * 0.55,
    );
    /* wet soil reads darker */ const sunH: any = state.cond.garden.sun;
    stage.sun.intensity = (1.3 + (sunH / 12) * 1.0) * (rain > 15 ? 0.4 : 1) * (isDark() ? 0.8 : 1);
    stage.hemi.intensity = rain > 15 ? 0.6 : 0.5;
    paintSky();
    applySeason(seasonAt(S, t));
    const P: any = S.pollinators[t];
    stage.bees.forEach((b: any, i: number) => (b.visible = i < Math.round((P / 100) * 14)));
    stage.particles.aphids.visible = S.aphids[t] > 30;
    stage.clouds.forEach((cl: any) => (cl.material.opacity = rain > 15 ? 0.95 : 0.75));
    const counts: Record<string, any> = {};
    plantMeshes.forEach(g => {
      const id: any = g.userData.id;
      const B: any = S.biomass[id] ? S.biomass[id][t] : 0.1,
        alive: any = S.alive[id] ? S.alive[id][t] : 0;
      counts[id] = alive;
      const cap: number = GP[id].area >= 0.8 ? 6 : GP[id].area >= 0.3 ? 10 : 18;
      g.visible = g.userData.i < Math.min(alive, cap);
      const H: any = S.health[id] ? S.health[id][t] : 1;
      g.scale.set(
        g.userData.k * (0.08 + B * 0.92),
        g.userData.k * (0.08 + B * 0.92) * (0.75 + 0.25 * H),
        g.userData.k * (0.08 + B * 0.92),
      );
      g.rotation.z = (1 - H) * 0.12;
      const pl: any = res.plants.find((p: any) => p.sp.id === id);
      if (g.userData.fruit) g.userData.fruit.visible = B > 0.6 && pl && pl.Y > 0;
      if (g.userData.flower) g.userData.flower.visible = B > 0.5;
    });
    Object.entries(speciesMat).forEach(([k, m]) => {
      if (k.startsWith('g:')) {
        const id: string = k.slice(2);
        const H: any = S.health[id] ? S.health[id][t] : 1;
        m.color = col('#ffffff').lerp(col('#c9a24a'), clamp(1 - H, 0, 1) * 0.85);
      }
    });
    $('#scene-labels').replaceChildren(
      ...Object.entries(counts).map(([id, n]) =>
        el('span', {}, el('i', { style: `background:${colorFor(id)}` }), `${GP[id].name} ${n}`),
      ),
    );
  }
  fxKeep();
  render();
}
