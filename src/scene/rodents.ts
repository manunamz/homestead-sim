import * as THREE from 'three';

import { face } from './effects';
import { merge, unit, vmat } from './geometry';
import { M, R, V3, fish, stage } from './stage';
import { state } from '../ui/state';

// rats and mice: small scurrying figures round the buildings and the feed, as many as the index says
function ratModel(c: string, s: number): THREE.Group {
  const P: any[] = [];
  const push = (geo: any, cc: string, m: any): number => P.push({ geo, color: cc, m });
  push(unit.sph(), c, M(-0.03, 0.07, 0, 0, 0, 0, 0.13, 0.075, 0.08));
  push(unit.sph(), c, M(0.1, 0.075, 0, 0, 0, -0.2, 0.085, 0.052, 0.055));
  push(unit.sph(), '#d8a0a0', M(0.182, 0.062, 0, 0, 0, 0, 0.014, 0.014, 0.014));
  [1, -1].forEach(k => {
    push(unit.sph(), '#c89a94', M(0.075, 0.125, k * 0.042, 0, 0, 0, 0.012, 0.03, 0.026));
    push(unit.sph(), '#0a0808', M(0.135, 0.095, k * 0.04, 0, 0, 0, 0.011, 0.011, 0.011));
    push(unit.sph(), '#c89a94', M(0.07, 0.012, k * 0.045, 0, 0, 0, 0.028, 0.012, 0.014));
    push(unit.sph(), '#c89a94', M(-0.1, 0.012, k * 0.055, 0, 0, 0, 0.035, 0.012, 0.016));
  });
  const tail: THREE.TubeGeometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      V3(-0.14, 0.06, 0),
      V3(-0.24, 0.03, 0.02),
      V3(-0.34, 0.02, -0.02),
      V3(-0.44, 0.03, 0.03),
    ]),
    10,
    0.009,
    5,
    false,
  );
  push(tail, '#c08a84', new THREE.Matrix4());
  const g: THREE.Group = new THREE.Group();
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(P), vmat({ roughness: 0.95 }));
  m.castShadow = true;
  g.add(m);
  g.scale.setScalar(s);
  g.userData = { rat: true };
  g.rotation.order = 'YXZ';
  return g;
}
export function buildRodents(sx: number, sz: number, sh: string): void {
  const bw: number = sh === 'barn' ? 4 : 3,
    bd: number = sh === 'barn' ? 3 : 2,
    x0: number = sx - bw / 2,
    x1: number = sx + bw / 2,
    z1: number = sz + bd / 2;
  stage.ratSpots =
    sh === 'none'
      ? [
        [sx, sz],
        [sx + 3.5, sz + 2],
        [sx + 1.5, sz + 3],
        [sx + 5, sz + 2.6],
      ]
      : [
        [x0 + 0.3, z1 + 0.15],
        [sx + 0.2, z1 + 0.3],
        [x1 - 0.2, z1 + 0.15],
        [x1 + 0.3, sz + 0.3],
      ];
  if (sh === 'barn')
    stage.ratSpots.push([x1 + 1.0, sz + 0.75], [x1 + 2.2, sz + 0.6], [x1 + 1.6, z1 + 0.4]);
  if (state.cond.pasture.feed !== 'none')
    stage.ratSpots.push([sx + 5.4, sz + 0.4], [sx + 6.6, sz + 0.6]);
  if ((state.cond.pasture.storage || 'open') === 'open' && state.cond.pasture.feed !== 'none') {
    const P: any[] = [];
    [
      [0, 0, 0],
      [0.42, 0.06, 0.3],
      [0.15, -0.4, -0.2],
    ].forEach(([a, b, r]) => {
      P.push({ geo: unit.sph(), color: '#c9b48a', m: M(a, 0.26, b, 0, r, 0, 0.22, 0.3, 0.17) });
      P.push({ geo: unit.sph(), color: '#e0c060', m: M(a, 0.5, b, 0, r, 0, 0.13, 0.05, 0.1) });
    });
    P.push({ geo: unit.disc(), color: '#dfba58', m: M(0.35, 0.018, 0.5, 0, 0, 0, 0.4, 1, 0.26) });
    const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(P), vmat({ roughness: 1 }));
    m.castShadow = true;
    m.position.set(x0 + 0.7, 0, z1 + 0.55);
    if (sh === 'none') m.position.set(sx + 0.6, 0, sz + 0.2);
    stage.root.add(m);
    stage.ratSpots.push(
      [m.position.x + 0.4, m.position.z + 0.5],
      [m.position.x - 0.3, m.position.z + 0.4],
    );
  } else if (state.cond.pasture.feed !== 'none') {
    const P: any[] = [];
    [
      [0, 0],
      [0.62, 0.05],
    ].forEach(([a, b]) => {
      P.push({ geo: unit.cyl(), color: '#9aa2a8', m: M(a, 0, b, 0, 0, 0, 0.26, 0.62, 0.26) });
      P.push({ geo: unit.cyl(), color: '#7c848a', m: M(a, 0.62, b, 0, 0, 0, 0.29, 0.07, 0.29) });
      P.push({ geo: unit.sph(), color: '#5c646a', m: M(a, 0.72, b, 0, 0, 0, 0.06, 0.03, 0.06) });
    });
    const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(P), vmat({ roughness: 0.4, metalness: 0.4 }));
    m.castShadow = true;
    m.position.set(x0 + 0.6, 0, z1 + 0.45);
    if (sh === 'none') m.position.set(sx + 0.6, 0, sz + 0.2);
    stage.root.add(m);
  }
  stage.rats = [];
  for (let i: number = 0; i < 14; i++) {
    const mouse: boolean = i % 3 === 2,
      g: THREE.Group = ratModel(mouse ? '#9a8a74' : i % 2 ? '#5e5248' : '#6e6054', mouse ? 0.5 : 0.75);
    const p: any = stage.ratSpots[i % stage.ratSpots.length];
    g.position.set(p[0] + R(-0.2, 0.2), 0, p[1] + R(-0.2, 0.2));
    g.visible = false;
    g.userData.i = i;
    g.userData.wait = R(0, 160);
    stage.root.add(g);
    stage.rats.push(g);
  }
  stage.ratN = 0;
}
export function stepRats(): void {
  const cats: any[] = fish.filter(g => g.visible && g.userData.id === 'barncat');
  stage.rats.forEach((g: any) => {
    if (!g.visible || g.userData.fxLock) return;
    const u: any = g.userData;
    const near: any = cats.find(
      c => Math.hypot(c.position.x - g.position.x, c.position.z - g.position.z) < 1.3,
    );
    if (near && !u.to) u.wait = 0;
    if (!u.to) {
      u.wait--;
      g.rotation.y += Math.sin(stage.frame * 0.2 + u.i) * 0.01;
      g.position.y = 0;
      if (u.wait <= 0) {
        let best: any = null,
          bd: number = -1;
        for (let k: number = 0; k < (near ? stage.ratSpots.length : 1); k++) {
          const s: any = near
                        ? stage.ratSpots[k]
                        : stage.ratSpots[Math.floor(Math.random() * stage.ratSpots.length)],
            d: number = near ? Math.hypot(near.position.x - s[0], near.position.z - s[1]) : 0;
          if (d > bd) {
            bd = d;
            best = s;
          }
        }
        u.to = [best[0] + R(-0.35, 0.35), best[1] + R(-0.2, 0.35)];
      }
      return;
    }
    const dx: number = u.to[0] - g.position.x,
      dz: number = u.to[1] - g.position.z,
      d: number = Math.hypot(dx, dz),
      v: number = near ? 0.055 : 0.034;
    if (d < v * 1.5) {
      u.to = null;
      u.wait = R(40, 240);
      return;
    }
    g.position.x += (dx / d) * v;
    g.position.z += (dz / d) * v;
    g.position.y = Math.abs(Math.sin(stage.frame * 0.7 + u.i)) * 0.02;
    face(g, dx, dz);
  });
}
