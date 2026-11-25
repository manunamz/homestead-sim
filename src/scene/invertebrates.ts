import * as THREE from 'three';

import { bodyGeo } from './fish';
import { leaf, merge, unit, vmat } from './geometry';
import { M } from './stage';
import { canvasTex, noise } from './texture';

const SHRIMP_LOOK: Record<string, any> = {
  cherry: { c: '#e0263a' },
  amano: { c: '#bdb59b', alpha: 0.8 },
  ghost: { c: '#d8d8c8', alpha: 0.55 },
  bamboo: { c: '#a06a4a', fans: true },
  crs: { c: '#e02a2a', band: '#f4f4f4' },
};
export function makeShrimp(sp: any, s: number): THREE.Group {
  const g: THREE.Group = new THREE.Group();
  const parts: any[] = [];
  const lk: any = SHRIMP_LOOK[sp.id] || { c: '#c8c0a8' };
  for (let i: number = 0; i < 7; i++) {
    const t: number = i / 6;
    const ang: number = -0.2 + t * 1.6;
    const x: number = 0.5 - t * 1.0,
      y: number = 0.12 * Math.sin(t * Math.PI) - 0.1 * t * t;
    const c: any = lk.band && i % 2 ? lk.band : lk.c;
    parts.push({
      geo: unit.sph(),
      m: M(x, y, 0, 0, 0, ang, 0.11 - t * 0.04, 0.1 - t * 0.03, 0.09 - t * 0.03),
      color: c,
    });
  }
  if (lk.fans) {
    [1, -1].forEach(sg =>
      parts.push({
        geo: leaf(0.3, 0.2, 0.2, 0, 4, 0),
        m: M(0.5, 0.05, sg * 0.06, -0.6, 0, sg * 0.4, 1, 1, 1),
        color: '#d8c8a8',
      }),
    );
  }
  const c: any = lk.c;
  parts.push({
    geo: leaf(0.18, 0.16, 0, 0, 3, 0),
    m: M(-0.55, -0.1, 0, 0, 0, Math.PI / 2 + 0.4, 1, 1, 1),
    color: c,
  });
  for (let i: number = 0; i < 5; i++) {
    [1, -1].forEach(sg =>
      parts.push({
        geo: unit.cyl(),
        m: M(0.35 - i * 0.14, -0.05, sg * 0.05, Math.PI / 2 + 0.4, 0, sg * 0.4, 0.008, 0.16, 0.008),
        color: c,
      }),
    );
  }
  [1, -1].forEach(sg =>
    parts.push({
      geo: unit.cyl(),
      m: M(0.55, 0.08, sg * 0.03, 0, 0, -Math.PI / 2 + 0.15 * sg, 0.006, 0.6, 0.006),
      color: c,
    }),
  );
  [1, -1].forEach(sg =>
    parts.push({ geo: unit.sph(), m: M(0.56, 0.1, sg * 0.06, 0, 0, 0, 0.025), color: '#111111' }),
  );
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    merge(parts),
    vmat({ transparent: !!lk.alpha, opacity: lk.alpha || 1, roughness: 0.4 }),
  );
  m.castShadow = true;
  g.add(m);
  g.scale.setScalar(s);
  g.userData.baseScale = s;
  return g;
}
export function makeCrayfish(sp: any, s: number): THREE.Group {
  const g: THREE.Group = new THREE.Group();
  const parts: any[] = [];
  const c: string = sp.id === 'bluecray' ? '#2a5ad8' : '#f08a2a';
  for (let i: number = 0; i < 6; i++) {
    const t: number = i / 5;
    parts.push({
      geo: unit.sph(),
      m: M(0.45 - t * 0.95, 0.1, 0, 0, 0, 0, 0.16 - t * 0.05, 0.13 - t * 0.04, 0.14 - t * 0.04),
      color: c,
    });
  }
  parts.push({
    geo: leaf(0.25, 0.3, 0, 0, 3, 0),
    m: M(-0.55, 0.08, 0, 0, 0, Math.PI / 2 + 0.3, 1, 1, 1),
    color: c,
  });
  [1, -1].forEach(sg => {
    parts.push({
      geo: unit.cyl(),
      m: M(0.5, 0.08, sg * 0.12, Math.PI / 2, sg * 0.5, 0, 0.03, 0.4, 0.03),
      color: c,
    });
    parts.push({
      geo: unit.sph(),
      m: M(0.85, 0.08, sg * 0.3, 0, 0, 0, 0.14, 0.08, 0.08),
      color: c,
    });
    parts.push({
      geo: unit.cyl(),
      m: M(0.55, 0.12, sg * 0.05, 0, 0, -Math.PI / 2 + sg * 0.2, 0.006, 0.7, 0.006),
      color: c,
    });
    for (let i: number = 0; i < 4; i++)
      parts.push({
        geo: unit.cyl(),
        m: M(0.3 - i * 0.18, 0.02, sg * 0.08, Math.PI / 2 + 0.5, 0, sg * 0.6, 0.012, 0.22, 0.012),
        color: c,
      });
  });
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(parts), vmat({ roughness: 0.5 }));
  m.castShadow = true;
  g.add(m);
  g.scale.setScalar(s);
  g.userData.baseScale = s;
  return g;
}
export function makeAxolotl(sp: any, s: number): THREE.Group {
  const g: THREE.Group = new THREE.Group();
  const parts: any[] = [];
  const c: string = '#f2c4c4';
  parts.push({ geo: bodyGeo('eel'), m: M(0, 0, 0, 0, 0, 0, 2.4, 1.1, 1.0), color: c });
  parts.push({ geo: unit.sph(), m: M(0.95, 0.02, 0, 0, 0, 0, 0.3, 0.2, 0.3), color: c });
  [1, -1].forEach(sg => {
    for (let i: number = 0; i < 3; i++)
      parts.push({
        geo: unit.cyl(),
        m: M(0.75 - i * 0.08, 0.12, sg * 0.2, -0.6, 0, sg * (-1.2 - i * 0.2), 0.02, 0.35, 0.02),
        color: '#e05a6a',
      });
    parts.push({
      geo: unit.cyl(),
      m: M(0.45, -0.1, sg * 0.18, Math.PI / 2 + 0.3, 0, sg * 0.6, 0.025, 0.25, 0.025),
      color: c,
    });
    parts.push({
      geo: unit.cyl(),
      m: M(-0.45, -0.1, sg * 0.16, Math.PI / 2 + 0.3, 0, sg * 0.6, 0.025, 0.25, 0.025),
      color: c,
    });
    parts.push({ geo: unit.sph(), m: M(1.05, 0.1, sg * 0.14, 0, 0, 0, 0.04), color: '#111111' });
  });
  parts.push({
    geo: leaf(0.9, 0.3, 0, 0, 5, 0),
    m: M(-0.2, 0.08, 0, 0, 0, -Math.PI / 2 - 0.2, 1, 1, 1),
    color: c,
  });
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(parts), vmat({ roughness: 0.6 }));
  m.castShadow = true;
  g.add(m);
  g.scale.setScalar(s);
  g.userData.baseScale = s;
  return g;
}
export function makeFrog(sp: any, s: number): THREE.Group {
  const g: THREE.Group = new THREE.Group();
  const parts: any[] = [];
  const c: string = '#6a8a4a';
  parts.push({ geo: unit.sph(), m: M(0, 0, 0, 0, 0, 0, 0.5, 0.28, 0.38), color: c });
  [1, -1].forEach(sg => {
    parts.push({
      geo: unit.cyl(),
      m: M(-0.3, -0.1, sg * 0.3, Math.PI / 2, 0, sg * 0.8, 0.04, 0.5, 0.04),
      color: c,
    });
    parts.push({
      geo: unit.cyl(),
      m: M(0.3, -0.1, sg * 0.25, Math.PI / 2, 0, sg * 0.4, 0.03, 0.3, 0.03),
      color: c,
    });
    parts.push({ geo: unit.sph(), m: M(0.42, 0.12, sg * 0.15, 0, 0, 0, 0.05), color: '#111111' });
  });
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(parts), vmat({ roughness: 0.6 }));
  m.castShadow = true;
  g.add(m);
  g.scale.setScalar(s);
  g.userData.baseScale = s;
  return g;
}
const SNAIL_LOOK: Record<string, any> = {
  nerite: { c: '#e8c04a', stripes: true },
  bladder: { c: '#b89a6a', alpha: 0.85 },
  mystery: { c: '#e0b040', sc: 1.5 },
  ramshorn: { c: '#8a4a2a', flat: true },
  mts: { c: '#6a5a4a', cone: true },
  assassin: { c: '#e0c040', stripes: true },
  rabbitsnail: { c: '#3a2a1a', cone: true, sc: 1.6 },
};
export function makeSnail(sp: any, s: number): THREE.Group {
  const g: THREE.Group = new THREE.Group();
  const lk: any = SNAIL_LOOK[sp.id] || { c: '#b89a6a' };
  const nerite: boolean = !!lk.stripes;
  const tex: THREE.CanvasTexture = canvasTex(128, 64, (x: any, w: any, h: any) => {
    x.fillStyle = lk.c;
    x.fillRect(0, 0, w, h);
    if (nerite) {
      x.fillStyle = '#1a1a1a';
      for (let i: number = 0; i < 9; i++) {
        x.beginPath();
        x.moveTo(i * 14, 0);
        x.lineTo(i * 14 + 6, 0);
        x.lineTo(i * 14 + 10, h);
        x.lineTo(i * 14 + 4, h);
        x.fill();
      }
    } else noise(x, w, h, ['#8a6a4a', '#d8c8a8'], 60, 3);
  });
  const prof: THREE.Vector2[] = lk.cone
                               ? [
                                 new THREE.Vector2(0, 0),
                                 new THREE.Vector2(0.3, 0.02),
                                 new THREE.Vector2(0.28, 0.3),
                                 new THREE.Vector2(0.15, 0.7),
                                 new THREE.Vector2(0, 1.0),
                               ]
                               : [
                                 new THREE.Vector2(0, 0),
                                 new THREE.Vector2(0.4, 0.02),
                                 new THREE.Vector2(0.42, 0.15),
                                 new THREE.Vector2(0.3, 0.33),
                                 new THREE.Vector2(0.1, 0.42),
                                 new THREE.Vector2(0, 0.43),
                               ];
  const shell: THREE.Mesh<THREE.LatheGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    new THREE.LatheGeometry(prof, 16),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.35,
      metalness: 0.1,
      transparent: !!lk.alpha,
      opacity: lk.alpha || 1,
    }),
  );
  shell.scale.set(1, lk.flat ? 0.35 : 0.9, 0.85);
  if (lk.cone) shell.rotation.z = -Math.PI / 2 + 0.3;
  if (lk.sc) {
    shell.scale.multiplyScalar(lk.sc);
  }
  shell.position.set(-0.05, 0.08, 0);
  shell.castShadow = true;
  g.add(shell);
  const parts: any = [
    { geo: unit.sph(), m: M(0.1, 0.03, 0, 0, 0, 0, 0.42, 0.08, 0.26), color: '#6a5a4a' },
    {
      geo: unit.cyl(),
      m: M(0.42, 0.06, 0.08, -0.4, 0, -0.5, 0.015, 0.22, 0.015),
      color: '#6a5a4a',
    },
    {
      geo: unit.cyl(),
      m: M(0.42, 0.06, -0.08, 0.4, 0, -0.5, 0.015, 0.22, 0.015),
      color: '#6a5a4a',
    },
  ];
  g.add(new THREE.Mesh(merge(parts), vmat()));
  g.scale.setScalar(Math.max(s, 0.3));
  g.userData.baseScale = Math.max(s, 0.3);
  return g;
}
