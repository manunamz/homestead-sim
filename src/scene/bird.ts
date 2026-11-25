import * as THREE from 'three';

import { loft, snoise } from './body-parts';
import { leaf, merge, unit, vmat } from './geometry';
import { KA, M, R } from './stage';
import { contactShadow, rimMat } from './texture';

export function bird(o: any): THREE.Group {
  const B: any[] = [],
    Hd: any[] = [],
    Wg: any[] = [];
  const push = (arr: any, geo: any, c: any, m: any): any => arr.push({ geo, color: c, m });
  const L: any = o.L,
    Hh: any = o.H,
    W: any = o.W || Hh * 0.9,
    lh: any = o.legH || Hh * 0.5,
    yb: any = lh + Hh * 0.5;
  {
    const tl: any = o.tilt || 0.15,
      up = (x: any): any => yb + x * Math.sin(tl);
    const bc: any = o.c,
      br: any = o.breastC || o.c;
    push(
      B,
      loft(
        [
          [-L * 0.52, up(-L * 0.52) + Hh * 0.12, Hh * 0.08, W * 0.1],
          [-L * 0.36, up(-L * 0.36) + Hh * 0.04, Hh * 0.36, W * 0.42],
          [-L * 0.08, up(-L * 0.08), Hh * 0.5, W * 0.52],
          [L * 0.2, up(L * 0.2), Hh * 0.48, W * 0.48],
          [L * 0.4, up(L * 0.4) + Hh * 0.06, Hh * 0.34, W * 0.34],
          [L * 0.5, up(L * 0.5) + Hh * 0.12, Hh * 0.14, W * 0.16],
        ],
        {
          seg: 16,
          paint: (x: number, y: number, z: number): any =>
            y < yb - Hh * 0.18 && x > -L * 0.2
              ? br
              : o.spots && snoise(x * 40, y * 40, z * 40) > 0.9
                ? o.spots
                : bc,
          color: o.c,
        },
      ),
      null,
      M(),
    );
  }
  if (o.spots)
    for (let i: number = 0; i < 24; i++)
      push(
        B,
        unit.lowsph(),
        o.spots,
        M(R(-L * 0.4, L * 0.3), yb + R(-Hh * 0.2, Hh * 0.3), R(-1, 1) * W * 0.45, 0, 0, 0, 0.012),
      );
  const tn: any = o.tail || 3;
  for (let i: number = 0; i < tn; i++) {
    const sp: number = (i - (tn - 1) / 2) * 0.25;
    if (o.fan)
      push(
        B,
        leaf(L * 0.6, L * 0.2, 0.1, 0, 4, 0),
        o.tailC || o.c,
        M((-L / 2) * 0.7, yb + Hh * 0.1, 0, 0, 0, 1.6 + sp * 1.4),
      );
    else
      push(
        B,
        leaf(L * 0.45 * (o.tailLen || 1), L * 0.12, 0.25, 0, 4, 0),
        o.tailC || o.c,
        M(
          (-L / 2) * 0.8,
          yb + Hh * 0.2,
          sp * W * 0.5,
          0,
          sp * 0.5,
          Math.PI / 2 + (o.tailUp || 0.5),
        ),
      );
  }
  [1, -1].forEach(sg =>
    push(
      Wg,
      leaf(L * 0.55, L * 0.3, 0.15, 0, 5, 0.2),
      o.wingC || o.c,
      M(L * 0.1, yb + Hh * 0.2, sg * W * 0.42, sg * (Math.PI / 2 + 0.25), 0, Math.PI / 2 + 0.3),
    ),
  );
  const nl: any = o.neckL || Hh * 0.4,
    a: any = o.neckAng || 1.2;
  push(Hd, unit.cyl(), o.c, M(0, 0, 0, 0, 0, -(Math.PI / 2 - a), W * 0.18, nl, W * 0.18));
  const hx: number = Math.cos(a) * nl,
    hy: number = Math.sin(a) * nl;
  const hs: any = o.headS || Hh * 0.3;
  push(Hd, unit.sph(), o.headC || o.c, M(hx, hy, 0, 0, 0, 0, hs * 0.6, hs * 0.5, hs * 0.5));
  push(
    Hd,
    unit.cone(),
    o.billC || '#e0a030',
    M(hx + hs * 0.5, hy - hs * 0.05, 0, 0, 0, -Math.PI / 2, hs * 0.18, hs * 0.45, hs * 0.12),
  );
  if (o.comb)
    push(
      Hd,
      unit.sph(),
      '#d83030',
      M(hx - hs * 0.1, hy + hs * 0.45, 0, 0, 0, 0, hs * 0.3, hs * 0.3, hs * 0.08),
    );
  if (o.wattle)
    push(
      Hd,
      unit.sph(),
      '#d83030',
      M(hx + hs * 0.3, hy - hs * 0.35, 0, 0, 0, 0, hs * 0.12, hs * 0.25, hs * 0.1),
    );
  [1, -1].forEach(sg =>
    push(
      Hd,
      unit.sph(),
      '#111111',
      M(hx + hs * 0.25, hy + hs * 0.1, sg * hs * 0.4, 0, 0, 0, hs * 0.08),
    ),
  );
  const g: THREE.Group = new THREE.Group();
  const mat: any = rimMat(vmat({ roughness: 0.8 }), 0.2);
  const body: THREE.Mesh<THREE.BufferGeometry, any> = new THREE.Mesh(merge(B), mat);
  body.castShadow = true;
  const head: THREE.Mesh<THREE.BufferGeometry, any> = new THREE.Mesh(merge(Hd), mat);
  head.position.set((L / 2) * 0.6, yb + Hh * 0.25, 0);
  const wings: THREE.Mesh<THREE.BufferGeometry, any> = new THREE.Mesh(merge(Wg), mat);
  g.add(body, head, wings);
  const legP: any[] = [];
  const pushL = (geo: any, c: any, m: any): number => legP.push({ geo, color: c, m });
  const lc: any = o.legC || '#d8a040';
  pushL(unit.cyl(), lc, M(0, 0, 0, Math.PI, 0, 0, 0.012, lh + Hh * 0.1, 0.012));
  [0, 1, -1].forEach(k =>
    pushL(
      new THREE.BoxGeometry(0.05, 0.008, 0.012),
      lc,
      M(0.02, -(lh + Hh * 0.1), k * 0.012, 0, k * 0.5, 0),
    ),
  );
  const lg: THREE.BufferGeometry = merge(legP);
  const legs: THREE.Mesh<THREE.BufferGeometry, any>[] = [
    [0.05, W * 0.2],
    [0.05, -W * 0.2],
  ].map(([x, z]) => {
    const m: THREE.Mesh<THREE.BufferGeometry, any> = new THREE.Mesh(lg, mat);
    m.position.set(x, lh + Hh * 0.1, z);
    g.add(m);
    return m;
  });
  g.add(contactShadow(L * 1.2, W * 1.6));
  g.userData = { head, legs, wings, body, neckAng: a, kind: 'bird', bodyY: yb };
  g.scale.setScalar(KA * (o.scale || 1));
  return g;
}
export function hawkModel(): THREE.Group {
  const P: any[] = [];
  const push = (geo: any, c: string, m: any): number => P.push({ geo, color: c, m });
  push(unit.sph(), '#5a4030', M(0, 0, 0, 0, 0, 0, 0.22, 0.08, 0.09));
  push(unit.sph(), '#3a2a20', M(0.2, 0.02, 0, 0, 0, 0, 0.07, 0.06, 0.06));
  [1, -1].forEach(sg =>
    push(
      leaf(0.6, 0.22, 0.05, 0, 5, 0),
      '#6a4a34',
      M(0.02, 0.01, sg * 0.05, sg * (Math.PI / 2 + 0.08), 0, Math.PI / 2),
    ),
  );
  push(leaf(0.22, 0.18, 0, 0, 3, 0), '#8a6a4a', M(-0.2, 0, 0, 0, 0, Math.PI / 2 + 0.1));
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(P), vmat({ roughness: 0.8 }));
  const g: THREE.Group = new THREE.Group();
  g.add(m);
  g.scale.setScalar(KA * 1.3);
  return g;
}
export function hiveModel(): THREE.Group {
  const parts: any[] = [];
  const push = (geo: any, c: string, m: any): number => parts.push({ geo, color: c, m });
  push(new THREE.BoxGeometry(0.5, 0.25, 0.4), '#f4f1e8', M(0, 0.4, 0));
  push(new THREE.BoxGeometry(0.5, 0.25, 0.4), '#efe9dc', M(0, 0.66, 0));
  push(new THREE.BoxGeometry(0.56, 0.06, 0.46), '#8a7a6a', M(0, 0.82, 0));
  [
    [0.2, 0.15],
    [-0.2, 0.15],
    [0.2, -0.15],
    [-0.2, -0.15],
  ].forEach(([x, z]) => push(unit.cyl(), '#6a5a4a', M(x, 0, z, 0, 0, 0, 0.025, 0.28, 0.025)));
  push(new THREE.BoxGeometry(0.2, 0.03, 0.05), '#333333', M(0, 0.3, 0.22));
  const g: THREE.Group = new THREE.Group();
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(parts), vmat({ roughness: 0.9 }));
  m.castShadow = true;
  g.add(m);
  g.userData.kind = 'static';
  g.scale.setScalar(KA);
  return g;
}
export function hutchModel(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const parts: any[] = [];
  const push = (geo: any, c: string, m: any): number => parts.push({ geo, color: c, m });
  push(new THREE.BoxGeometry(1.2, 0.7, 0.7), '#9a7a56', M(0, 0.75, 0));
  push(new THREE.BoxGeometry(1.3, 0.06, 0.8), '#5a4a3a', M(0, 1.12, 0, 0.15));
  [
    [0.5, 0.3],
    [-0.5, 0.3],
    [0.5, -0.3],
    [-0.5, -0.3],
  ].forEach(([x, z]) => push(unit.cyl(), '#6a5a4a', M(x, 0, z, 0, 0, 0, 0.03, 0.42, 0.03)));
  push(new THREE.BoxGeometry(0.5, 0.5, 0.02), '#2a2a2a', M(0.3, 0.75, 0.36));
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(parts), vmat({ roughness: 0.9 }));
  m.castShadow = true;
  return m;
}
