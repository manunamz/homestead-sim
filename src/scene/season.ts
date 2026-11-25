import * as THREE from 'three';

import { col, stage, trees } from './stage';
import { clamp } from '../sim/util';

export function seasonAt(S: any, t: number): any {
  const T: any = S.temp,
    avgOf = (a: number, b: number): number => {
      let s2: number = 0,
        k: number = 0;
      for (let i: number = Math.max(0, a); i <= Math.max(0, b); i++) {
        s2 += T[i];
        k++;
      }
      return s2 / Math.max(1, k);
    };
  const avg: number = avgOf(t - 5, t),
    prev: number = avgOf(t - 11, t - 6),
    falling: boolean = avg < prev - 0.4;
  let leaf: any,
    autumn: number = 0,
    spring: number = 0;
  if (avg >= 13) {
    leaf = 1;
  } else if (avg <= 4) {
    leaf = 0;
  } else {
    const f: number = (avg - 4) / 9;
    if (falling) {
      leaf = Math.min(1, f * 1.6);
      autumn = clamp(1.2 - f, 0, 1);
    } else {
      leaf = f;
      spring = 1 - f;
    }
  }
  let snow: number = 0;
  for (let i: number = Math.max(0, t - 8); i <= t; i++) {
    const r: any = S.rain[i] || 0;
    if (S.tmin[i] < -0.5 && r > 3) snow = Math.min(1, snow + r / 22);
    if (T[i] > 5) snow *= 0.25;
    else if (T[i] > 2) snow *= 0.6;
  }
  const frost: number = S.tmin[t] < 0 ? clamp(-S.tmin[t] / 5, 0, 1) : 0,
    dry: number = S.moisture ? clamp((0.42 - S.moisture[t]) / 0.3, 0, 1) : 0;
  return { avg, leaf, autumn, spring, snow, frost, dry, T: T[t], wet: (S.rain[t] || 0) > 15 };
}
const AUTUMN: THREE.Color[] = ['#c8742a', '#d6a22c', '#a8422a'].map(c => new THREE.Color(c).convertSRGBToLinear());
export function grassColour(se: any): THREE.Color {
  return col('#5a8a3a').lerp(col('#7cb447'), se.spring * 0.6)
                       .lerp(col('#8a8058'), (1 - se.leaf) * 0.85)
                       .lerp(col('#c2a660'), se.dry * 0.8)
                       .lerp(col('#c8d2d6'), se.frost * 0.6)
                       .lerp(col('#f4f6f8'), se.snow * 0.92);
}
export function applySeason(se: any, groundTint?: any): void {
  const snowC: THREE.Color = col('#f6f8fa');
  const g: THREE.Color = grassColour(se);
  if (groundTint) g.multiply(groundTint);
  if (stage.outdoorGround) stage.outdoorGround.material.color.copy(g);
  if (stage.looseGrass) stage.looseGrass.material.color.copy(g);
  trees.forEach(tr => {
    const u: any = tr.userData,
      c: any = u.crown;
    c.visible = se.leaf > 0.06;
    const sc: number = 0.55 + 0.45 * Math.min(1, se.leaf * 1.2);
    c.scale.set(sc, 0.7 + 0.3 * sc, sc);
    c.position.y = (1 - sc) * 0.6;
    const cc: any = u.green.clone()
                           .lerp(col('#8fc24a'), se.spring * 0.7)
                           .lerp(AUTUMN[u.tint], se.autumn)
                           .lerp(snowC, se.snow * 0.5);
    c.material.color.copy(cc);
  });
  if (stage.horizonMesh)
    stage.horizonMesh.material.color.copy(
      col('#ffffff')
        .lerp(col('#a89a86'), (1 - se.leaf) * 0.6)
        .lerp(col('#e0b070'), se.autumn * 0.35)
        .lerp(snowC, se.snow * 0.7),
    );
  // the sun rides low and amber in the cold months and high and white in summer
  const el: number = ((14 + clamp((se.avg + 4) / 28, 0, 1) * 48) * Math.PI) / 180,
    az: number = 0.7;
  stage.sun.position.set(
    Math.cos(el) * Math.cos(az) * 22,
    Math.sin(el) * 22,
    Math.cos(el) * Math.sin(az) * 22,
  );
  stage.sun.color.copy(col('#ffd2a0').lerp(col('#fff2dc'), clamp((se.avg - 2) / 18, 0, 1)));
  stage.roofMats.forEach((m: any) => {
    m.emissiveIntensity = se.snow * 0.55;
    m.roughness = 0.55 + se.snow * 0.4;
  });
  if (stage.dungMesh) stage.dungMesh.visible = se.snow < 0.45;
  if (stage.particles.rain) stage.particles.rain.visible = se.wet && se.T >= 1.5;
  if (stage.particles.snow)
    stage.particles.snow.visible = (se.wet && se.T < 1.5) || (se.snow > 0.5 && se.T < 0 && se.wet);
}
