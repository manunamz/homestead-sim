import type { PastureAnimal } from '../sim/types';
import * as THREE from 'three';

import { ANIMAL_LOOK, PREDATOR_LOOK } from './animal-looks';
import { hawkModel, hutchModel } from './bird';
import { leaf, merge, unit, vmat } from './geometry';
import {
  cellGrass,
  grassBlades,
  makeGround,
  makeHorizon,
  makeTree,
  paintSky,
  snowPoints,
} from './landscape';
import { buildRodents } from './rodents';
import { applySeason, grassColour, seasonAt } from './season';
import { M, R, col, fish, plantMeshes, speciesMat, stage } from './stage';
import { canvasTex } from './texture';
import { isDark } from './theme';
import { PA } from '../sim/lookup';
import { GRASS, ptag } from '../sim/pasture-rules';
import { clamp } from '../sim/util';
import { $, el } from '../ui/dom';
import { colorFor, state } from '../ui/state';

export function cellBounds(i: number): any {
  const { cols, rows, lane = 0 } = stage.paddockGrid;
  const { w, d } = stage.paddock;
  const c: number = i % cols,
    r: number = Math.floor(i / cols);
  const dd: number = d - lane;
  return {
    x0: -w / 2 + (c * w) / cols + 0.5,
    x1: -w / 2 + ((c + 1) * w) / cols - 0.5,
    z0: -d / 2 + lane + (r * dd) / rows + 0.5,
    z1: -d / 2 + lane + ((r + 1) * dd) / rows - 0.5,
  };
}
export function buildPasture(): void {
  stage.paddock = { w: 14, d: 8.75 };
  const { w, d } = stage.paddock;
  stage.dist = 19;
  stage.target.set(0, 1.2, 0);
  const skyG: THREE.SphereGeometry = new THREE.SphereGeometry(110, 24, 12);
  skyG.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(skyG.attributes.position.count * 3), 3),
  );
  stage.sky = new THREE.Mesh(
    skyG,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }),
  );
  stage.root.add(stage.sky);
  paintSky();
  stage.pastureGround = makeGround(220, Math.max(w, d) * 0.9 + 9, 60);
  stage.outdoorGround = stage.pastureGround;
  stage.root.add(stage.pastureGround);
  stage.root.add(makeHorizon(88));
  stage.root.add(
    (stage.looseGrass = grassBlades(
      3400,
      Math.max(w, d) * 0.5,
      Math.max(w, d) * 1.5 + 6,
      (x: any, z: number) => Math.abs(x) < w / 2 + 0.3 && Math.abs(z) < d / 2 + 0.3,
    )),
  );
  // tufts inside the paddock
  {
    const NPt: number = Number(state.cond.pasture.paddocks) || 1;
    const cols: number = NPt >= 4 ? (NPt >= 8 ? 4 : 2) : NPt >= 2 ? 2 : 1,
      rows: number = Math.ceil(NPt / cols);
    const tm: THREE.MeshStandardMaterial = vmat({ roughness: 0.9 });
    speciesMat['tufts'] = tm;
    for (let i: number = 0; i < NPt; i++) {
      const c: number = i % cols,
        r: number = Math.floor(i / cols);
      const laneT: number = NPt > 1 && (state.cond.pasture.layout || 'lane') === 'lane' ? 1.1 : 0;
      const x0: number = -w / 2 + (c * w) / cols,
        x1: number = -w / 2 + ((c + 1) * w) / cols,
        z0: number = -d / 2 + laneT + (r * (d - laneT)) / rows,
        z1: number = -d / 2 + laneT + ((r + 1) * (d - laneT)) / rows;
      const tufts: any[] = [];
      for (let j: number = 0; j < Math.round(260 / NPt); j++) {
        const x: number = R(x0 + 0.3, x1 - 0.3),
          z: number = R(z0 + 0.3, z1 - 0.3);
        for (let k: number = 0; k < 4; k++)
          tufts.push({
            geo: leaf(R(0.12, 0.25), 0.03, R(0.2, 0.6), 0, 4, 0),
            color: k % 2 ? '#5a9a3a' : '#7ab84a',
            m: M(
              x + R(-0.08, 0.08),
              0,
              z + R(-0.08, 0.08),
              -(Math.PI / 2 - R(1.0, 1.5)),
              stage.rng() * 6.28,
              0,
            ),
          });
      }
      const tuftMesh: THREE.InstancedMesh<any, THREE.MeshStandardMaterial> = cellGrass(
        x0 + 0.25,
        x1 - 0.25,
        z0 + 0.25,
        z1 - 0.25,
        Math.round(3600 / NPt),
      );
      tuftMesh.userData.isTufts = true;
      tuftMesh.userData.cell = i;
      stage.root.add(tuftMesh);
      plantMeshes.push(tuftMesh);
    }
  }
  // fence
  const f: any = state.cond.pasture.fence;
  if (f !== 'none') {
    const posts: any[] = [];
    const push = (geo: any, c: string, m: any): number => posts.push({ geo, color: c, m });
    const pts: any[] = [];
    const step: number = 1.25;
    for (let x: number = -w / 2; x <= w / 2 + 0.01; x += step) {
      pts.push([x, -d / 2], [x, d / 2]);
    }
    for (let z: number = -d / 2 + step; z < d / 2; z += step) {
      pts.push([-w / 2, z], [w / 2, z]);
    }
    pts.forEach(([x, z]) =>
      push(unit.cyl(), '#6a5234', M(x, 0, z, 0, 0, 0, 0.05, f === 'proof' ? 1.3 : 1.0, 0.05)),
    );
    const pm: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(posts), vmat({ roughness: 0.9 }));
    pm.castShadow = true;
    stage.root.add(pm);
    const wires: any[] = [];
    const hs: number[] =
      f === 'basic'
        ? [0.3, 0.55, 0.8]
        : f === 'electric'
          ? [0.35, 0.7]
          : [0.2, 0.45, 0.7, 0.95, 1.2];
    const corners: number[][] = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ];
    hs.forEach(h => {
      for (let i: number = 0; i < 4; i++) {
        const a: number[] = corners[i],
          b: number[] = corners[(i + 1) % 4];
        wires.push(a[0], h, a[1], b[0], h, b[1]);
      }
    });
    if (f === 'proof') {
      for (let i: number = 0; i < 4; i++) {
        const a: number[] = corners[i],
          b: number[] = corners[(i + 1) % 4];
        const n: number = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3);
        for (let k: number = 0; k <= n; k++) {
          const t: number = k / n;
          wires.push(
            a[0] + (b[0] - a[0]) * t,
            0.05,
            a[1] + (b[1] - a[1]) * t,
            a[0] + (b[0] - a[0]) * t,
            1.25,
            a[1] + (b[1] - a[1]) * t,
          );
        }
      }
    }
    const wg: THREE.BufferGeometry = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    stage.root.add(
      new THREE.LineSegments(
        wg,
        new THREE.LineBasicMaterial({
          color: f === 'electric' ? 0xe8c43a : 0x9a9a92,
          transparent: true,
          opacity: 0.8,
        }),
      ),
    );
  }
  // internal paddock fences
  const NP: number = Number(state.cond.pasture.paddocks) || 1;
  const layout: any = NP > 1 ? state.cond.pasture.layout || 'lane' : 'lane';
  const lane: number = NP > 1 && layout === 'lane' ? 1.1 : 0;
  const cols: number = NP >= 16 ? 4 : NP >= 8 ? 4 : NP >= 4 ? 2 : NP >= 2 ? 2 : 1,
    rows: number = Math.ceil(NP / cols);
  stage.paddockGrid = { cols, rows, NP, lane };
  const dd: number = d - lane,
    zTop: number = -d / 2 + lane;
  if (NP > 1) {
    const lines: any[] = [];
    for (let c: number = 1; c < cols; c++) {
      const x: number = -w / 2 + (c * w) / cols;
      lines.push(x, 0.5, zTop, x, 0.5, d / 2, x, 0.9, zTop, x, 0.9, d / 2);
    }
    for (let r: number = 1; r < rows; r++) {
      const z: number = zTop + (r * dd) / rows;
      lines.push(-w / 2, 0.5, z, w / 2, 0.5, z, -w / 2, 0.9, z, w / 2, 0.9, z);
    }
    if (lane) {
      for (let c: number = 0; c < cols; c++) {
        const x0: number = -w / 2 + (c * w) / cols,
          x1: number = -w / 2 + ((c + 1) * w) / cols,
          gx: number = (x0 + x1) / 2;
        [
          [x0, gx - 0.45],
          [gx + 0.45, x1],
        ].forEach(([a, b]) => {
          lines.push(a, 0.5, zTop, b, 0.5, zTop, a, 0.9, zTop, b, 0.9, zTop);
        });
      }
      const laneM: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
        new THREE.PlaneGeometry(w, lane),
        new THREE.MeshStandardMaterial({ color: col('#9a8460'), roughness: 1 }),
      );
      laneM.rotation.x = -Math.PI / 2;
      laneM.position.set(0, 0.012, -d / 2 + lane / 2);
      stage.root.add(laneM);
    }
    const ig: THREE.BufferGeometry = new THREE.BufferGeometry();
    ig.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    stage.root.add(
      new THREE.LineSegments(
        ig,
        new THREE.LineBasicMaterial({ color: 0xe8c43a, transparent: true, opacity: 0.9 }),
      ),
    );
    const posts: any[] = [];
    for (let c: number = 1; c < cols; c++)
      for (let r: number = 0; r <= rows; r++)
        posts.push({
          geo: unit.cyl(),
          color: '#8a7a5a',
          m: M(-w / 2 + (c * w) / cols, 0, zTop + (r * dd) / rows, 0, 0, 0, 0.03, 1.0, 0.03),
        });
    for (let r: number = lane ? 0 : 1; r < rows; r++)
      for (let c: number = 0; c <= cols; c++)
        posts.push({
          geo: unit.cyl(),
          color: '#8a7a5a',
          m: M(-w / 2 + (c * w) / cols, 0, zTop + (r * dd) / rows, 0, 0, 0, 0.03, 1.0, 0.03),
        });
    if (lane)
      for (let c: number = 0; c < cols; c++) {
        const gx: number = -w / 2 + ((c + 0.5) * w) / cols;
        [-0.45, 0.45].forEach(o =>
          posts.push({
            geo: unit.cyl(),
            color: '#6a5234',
            m: M(gx + o, 0, zTop, 0, 0, 0, 0.045, 1.1, 0.045),
          }),
        );
      }
    if (posts.length) stage.root.add(new THREE.Mesh(merge(posts), vmat({ roughness: 0.9 })));
    if (layout === 'portable') {
      for (let i: number = 0; i < NP; i++) {
        const b: any = cellBounds(i);
        const tr: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.35, 0.4),
          new THREE.MeshStandardMaterial({ color: col('#7a8088'), roughness: 0.6 }),
        );
        tr.position.set(b.x1 - 0.3, 0.17, b.z0 - 0.1);
        stage.root.add(tr);
        const wtr: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
          new THREE.BoxGeometry(0.72, 0.02, 0.32),
          new THREE.MeshStandardMaterial({ color: col('#4f9fc8'), roughness: 0.1 }),
        );
        wtr.position.set(b.x1 - 0.3, 0.33, b.z0 - 0.1);
        stage.root.add(wtr);
      }
    }
  }
  // shelter
  const sh: any = state.cond.pasture.shelter;
  const sx: number = lane ? -w / 2 - 2.4 : -w / 2 + 2.2,
    sz: number = lane ? -d / 2 + 0.6 : -d / 2 + lane + 1.6;
  if (sh !== 'none') {
    const big: boolean = sh === 'barn';
    const parts: any[] = [];
    const push = (geo: any, c: string, m: any): number => parts.push({ geo, color: c, m });
    const bw: number = big ? 4 : 3,
      bh: number = big ? 2.4 : 1.7,
      bd: number = big ? 3 : 2;
    push(new THREE.BoxGeometry(bw + 0.08, 0.12, bd + 0.08), '#e8e2d6', M(0, bh - 0.06, 0));
    [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].forEach(([a, b2]) =>
      push(new THREE.BoxGeometry(0.1, bh, 0.1), '#e8e2d6', M((a * bw) / 2, bh / 2, (b2 * bd) / 2)),
    );
    push(
      new THREE.BoxGeometry(bw * 0.35, bh * 0.7, 0.05),
      '#2a2420',
      M(0, bh * 0.35, bd / 2 + 0.03),
    );
    const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(parts), vmat({ roughness: 0.9 }));
    m.castShadow = m.receiveShadow = true;
    m.position.set(sx, 0, sz);
    stage.root.add(m);
    stage.shelterObjs.push(m);
    const boards: THREE.CanvasTexture = canvasTex(
      256,
      128,
      (x: any, W: number, H: number) => {
        x.fillStyle = big ? '#9a3426' : '#8a6a48';
        x.fillRect(0, 0, W, H);
        for (let b: number = 0; b < W; b += 16) {
          x.fillStyle = `rgba(0,0,0,${0.18 + stage.rng() * 0.12})`;
          x.fillRect(b, 0, 2, H);
          x.fillStyle = `rgba(255,255,255,${0.04 + stage.rng() * 0.05})`;
          x.fillRect(b + 3, 0, 10, H);
        }
        for (let i: number = 0; i < 300; i++) {
          x.fillStyle = `rgba(40,20,10,${stage.rng() * 0.12})`;
          x.fillRect(stage.rng() * W, stage.rng() * H, 1, 4 + stage.rng() * 10);
        }
      },
      [bw * 1.3, 1],
    );
    const walls: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ map: boards, roughness: 0.85 }),
    );
    walls.position.set(sx, bh / 2, sz);
    walls.castShadow = walls.receiveShadow = true;
    stage.root.add(walls);
    stage.shelterObjs.push(walls);
    const tin: THREE.CanvasTexture = canvasTex(
      128,
      128,
      (x: any, W: number, H: number) => {
        x.fillStyle = '#6d7478';
        x.fillRect(0, 0, W, H);
        for (let b: number = 0; b < W; b += 8) {
          const g: any = x.createLinearGradient(b, 0, b + 8, 0);
          g.addColorStop(0, '#59606a');
          g.addColorStop(0.5, '#8d959a');
          g.addColorStop(1, '#59606a');
          x.fillStyle = g;
          x.fillRect(b, 0, 8, H);
        }
        for (let i: number = 0; i < 120; i++) {
          x.fillStyle = `rgba(120,70,40,${stage.rng() * 0.15})`;
          x.fillRect(stage.rng() * W, stage.rng() * H, 2 + stage.rng() * 4, 2 + stage.rng() * 6);
        }
      },
      [bw * 1.4, 1],
    );
    const roofM: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      map: tin,
      roughness: 0.55,
      metalness: 0.35,
      emissive: 0xffffff,
      emissiveIntensity: 0,
    });
    stage.roofMats.push(roofM);
    [
      [1, 0.45],
      [-1, -0.45],
    ].forEach(([side, ang]) => {
      const r: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.06, bd / 2 + 0.35), roofM);
      r.position.set(sx, bh + 0.3, sz + side * (bd / 4 + 0.05));
      r.rotation.x = ang;
      r.castShadow = r.receiveShadow = true;
      stage.root.add(r);
      stage.shelterObjs.push(r);
    });
    if (big) {
      const cp: any[] = [];
      const push2 = (geo: any, c: string, m: any): number => cp.push({ geo, color: c, m });
      push2(new THREE.BoxGeometry(1.3, 1.0, 1.0), '#c8b088', M(0, 0.75, 0));
      push2(new THREE.BoxGeometry(1.4, 0.08, 1.15), '#4a3a30', M(0, 1.3, 0, 0.2));
      push2(new THREE.BoxGeometry(0.3, 0.3, 0.04), '#2a2420', M(0.3, 0.5, 0.52));
      push2(new THREE.BoxGeometry(0.3, 0.04, 0.9), '#9a7a56', M(0.3, 0.25, 0.9, 0.6));
      [
        [0.5, 0.4],
        [-0.5, 0.4],
        [0.5, -0.4],
        [-0.5, -0.4],
      ].forEach(([x, z]) => push2(unit.cyl(), '#6a5a4a', M(x, 0, z, 0, 0, 0, 0.04, 0.3, 0.04)));
      const coopT: THREE.CanvasTexture = canvasTex(
        128,
        128,
        (x: any, W: number, H: number) => {
          x.fillStyle = '#ffffff';
          x.fillRect(0, 0, W, H);
          for (let b: number = 0; b < H; b += 12) {
            x.fillStyle = `rgba(60,40,20,${0.25 + stage.rng() * 0.1})`;
            x.fillRect(0, b, W, 2);
            x.fillStyle = 'rgba(255,255,255,0.08)';
            x.fillRect(0, b + 3, W, 4);
          }
          for (let i: number = 0; i < 160; i++) {
            x.fillStyle = `rgba(70,45,25,${stage.rng() * 0.12})`;
            x.fillRect(stage.rng() * W, stage.rng() * H, 6 + stage.rng() * 14, 1);
          }
        },
        [2, 2],
      );
      const coop: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(cp), vmat({ roughness: 0.9, map: coopT }));
      coop.castShadow = true;
      coop.position.set(sx + bw / 2 + 1.4, 0, sz);
      stage.root.add(coop);
      stage.shelterObjs.push(coop);
    }
  }
  // water
  const wt: any = state.cond.pasture.water;
  const tx: number = lane ? -w / 2 + 1.6 : NP > 1 ? -w / 2 + 1.4 : 0,
    tz: number = lane ? -d / 2 + lane / 2 : NP > 1 ? zTop + 2.6 : d / 2 - 0.8;
  if (wt === 'trough' && layout !== 'portable') {
    const tr: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.45, 0.6),
      new THREE.MeshStandardMaterial({ color: col('#7a8088'), roughness: 0.6 }),
    );
    tr.position.set(tx, 0.22, tz);
    tr.castShadow = true;
    stage.root.add(tr);
    const wtr: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.02, 0.5),
      new THREE.MeshStandardMaterial({ color: col('#4f9fc8'), roughness: 0.1 }),
    );
    wtr.position.set(tx, 0.42, tz);
    stage.root.add(wtr);
  } else if (wt === 'pond') {
    const pond: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 24),
      new THREE.MeshStandardMaterial({ color: col('#3f86b0'), roughness: 0.1, metalness: 0.2 }),
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(w / 2 - 3, 0.02, d / 2 - 2.6);
    pond.scale.set(1, 0.7, 1);
    stage.root.add(pond);
    const mud: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 24),
      new THREE.MeshStandardMaterial({ color: col('#7a6a50'), roughness: 1 }),
    );
    mud.rotation.x = -Math.PI / 2;
    mud.position.set(w / 2 - 3, 0.01, d / 2 - 2.6);
    mud.scale.set(1, 0.7, 1);
    stage.root.add(mud);
  }
  // hay
  stage.hayBales = [];
  if (state.cond.pasture.feed !== 'none') {
    for (let i: number = 0; i < 2; i++) {
      const b: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 1.1, 14),
        new THREE.MeshStandardMaterial({ color: col('#d9b86a'), roughness: 1 }),
      );
      b.rotation.z = Math.PI / 2;
      b.position.set(sx + 6.2 + i * 1.2, 0.6, sz - 0.3);
      b.castShadow = true;
      stage.root.add(b);
      stage.hayBales.push(b);
    }
  }
  // gate, worn ground, dung, hedges
  {
    const gp: any[] = [];
    const push = (geo: any, c: string, m: any): number => gp.push({ geo, color: c, m });
    const gx: number = w / 2,
      gz: number = d / 2 - 2.4;
    push(unit.cyl(), '#5a4a34', M(gx, 0, gz - 0.7, 0, 0, 0, 0.07, 1.15, 0.07));
    push(unit.cyl(), '#5a4a34', M(gx, 0, gz + 0.7, 0, 0, 0, 0.07, 1.15, 0.07));
    for (let i: number = 0; i < 4; i++)
      push(new THREE.BoxGeometry(0.05, 0.06, 1.4), '#8a7a5a', M(gx, 0.25 + i * 0.25, gz));
    push(new THREE.BoxGeometry(0.05, 0.06, 1.5), '#8a7a5a', M(gx, 0.6, gz, 0.8, 0, 0));
    const gm: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(gp), vmat({ roughness: 0.9 }));
    gm.castShadow = true;
    stage.root.add(gm);
    const worn: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 20),
      new THREE.MeshStandardMaterial({
        color: col('#7a6248'),
        roughness: 1,
        transparent: true,
        opacity: 0.85,
      }),
    );
    worn.rotation.x = -Math.PI / 2;
    worn.position.set(tx, 0.013, tz);
    worn.scale.set(1.3, 0.6, 1);
    if (!(lane || layout === 'portable')) stage.root.add(worn);
    const path: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 1.1),
      new THREE.MeshStandardMaterial({
        color: col('#8a7250'),
        roughness: 1,
        transparent: true,
        opacity: 0.7,
      }),
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(gx + 1.2, 0.011, gz);
    stage.root.add(path);
    const dp: any[] = [];
    for (let i: number = 0; i < 40; i++)
      dp.push({
        geo: unit.disc(),
        color: i % 3 ? '#4a3a28' : '#5a4a30',
        m: M(
          R(-w / 2 + 0.5, w / 2 - 0.5),
          0.015,
          R(-d / 2 + 0.5, d / 2 - 0.5),
          0,
          0,
          0,
          R(0.08, 0.16),
          1,
          R(0.06, 0.12),
        ),
      });
    stage.dungMesh = new THREE.Mesh(merge(dp), vmat({ roughness: 1 }));
    stage.root.add(stage.dungMesh);
    if (state.cond.pasture.browse) {
      const hp: any[] = [];
      for (let x: number = -w / 2 + 0.6; x < w / 2; x += 0.9) {
        for (let k: number = 0; k < 3; k++)
          hp.push({
            geo: unit.sph(),
            color: k % 2 ? '#2f5a2a' : '#3d6e34',
            m: M(
              x + R(-0.2, 0.2),
              R(0.3, 0.7),
              -d / 2 - 0.6 + R(-0.25, 0.25),
              0,
              0,
              0,
              R(0.45, 0.7),
              R(0.5, 0.9),
              R(0.45, 0.7),
            ),
          });
      }
      const hedge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(hp), vmat({ roughness: 0.95 }));
      hedge.castShadow = true;
      stage.root.add(hedge);
    }
  }
  stage.hawk = hawkModel();
  stage.hawk.visible = false;
  stage.hawk.userData = { cx: sx + 3.5, cz: sz + 1.5, t: 0 };
  stage.root.add(stage.hawk);
  // trees outside
  for (let i: number = 0; i < 6; i++) {
    const t: THREE.Group = makeTree(R(4.5, 7), i);
    const side: number = i % 2 ? 1 : -1;
    t.position.set(side * (w / 2 + R(3, 8)), 0, R(-d / 2 - 4, d / 2 + 2));
    t.rotation.y = stage.rng() * 6.28;
    stage.root.add(t);
  }
  // animals
  const entries: [string, unknown][] = Object.entries(state.stock.pasture).filter(([id, n]) => PA[id] && (n as any) > 0);
  let hutch: any = null;
  const catHome: number[] = [sx + 0.4, sz + (sh === 'barn' ? 2.4 : sh === 'shed' ? 1.9 : 0.6)];
  buildRodents(sx, sz, sh);
  entries.forEach(([id, n]) => {
    const sp: PastureAnimal = PA[id];
    const cap: number = sp.au >= 1 ? 8 : sp.au >= 0.2 ? 16 : 20;
    const maker: any = ANIMAL_LOOK[id] || ANIMAL_LOOK.sheep;
    const breeds: boolean =
      ['sheep', 'goat', 'dairygoat', 'cow', 'dairycow', 'rabbit'].includes(id) &&
      (state.cond.pasture.birthing || 'spring') !== 'none';
    const total: number = Math.min(cap, breeds ? (n as any) + Math.ceil((n as any) * (id === 'rabbit' ? 6 : 1.7)) : n);
    for (let i: number = 0; i < total; i++) {
      const g: any = maker(i);
      if (id === 'barncat') g.scale.multiplyScalar(2);
      if (i >= (n as any)) {
        g.scale.multiplyScalar(id === 'rabbit' ? 0.7 : 0.55);
        g.userData.young = true;
      }
      /* spare, smaller bodies for this year's young */ if (!speciesMat['a:' + id])
        speciesMat['a:' + id] = g.children[0].material;
      else
        g.traverse((m: any) => {
          if (m.material && !m.userData.keepMat) m.material = speciesMat['a:' + id];
        });
      const poultry: boolean = ptag(sp, 'poultry'),
        hutchy: boolean = ptag(sp, 'hutch'),
        bees: boolean = ptag(sp, 'bees');
      let x: any, z: any;
      if (bees) {
        x = w / 2 - 1.2 - i * 0.9;
        z = -d / 2 + 0.9;
      } else if (hutchy) {
        if (!hutch) {
          hutch = hutchModel();
          hutch.position.set(sx + 2.2, 0, sz - 0.2);
          stage.root.add(hutch);
        }
        x = sx + 2.2 + R(-0.9, 0.9);
        z = sz + 0.8 + R(0, 0.6);
      } else if (ptag(sp, 'cat')) {
        x = catHome[0] + R(-1.2, 1.2);
        z = catHome[1] + R(-0.4, 0.8);
      } else if (poultry && sh === 'barn') {
        x = sx + 3.5 + R(-1.2, 1.2);
        z = sz + R(0.6, 2.2);
      } else {
        x = R(-w / 2 + 1, w / 2 - 1);
        z = R(-d / 2 + 1, d / 2 - 1);
      }
      g.position.set(x, 0, z);
      g.rotation.y = stage.rng() * 6.28;
      g.userData = {
        ...g.userData,
        id,
        sp,
        i,
        vel: 0,
        heading: stage.rng() * 6.28,
        timer: R(20, 200),
        graze: stage.rng() < 0.5,
        phase: stage.rng() * 6.28,
        home: [x, z],
        bees,
      };
      stage.root.add(g);
      fish.push(g);
    }
  });
  // predator figures (outside the fence)
  stage.predatorFigs = PREDATOR_LOOK.map((mk: any, c: any) => {
    const g: THREE.Group = mk();
    g.userData.pred = { c, t: 0, side: 1 };
    g.position.set(w / 2 + 6, 0, -d / 2 - 1);
    g.visible = false;
    stage.root.add(g);
    return g;
  });
  for (let i: number = 0; i < 4; i++) {
    const parts: any[] = [];
    for (let j: number = 0; j < 6; j++)
      parts.push({
        geo: unit.sph(),
        m: M(R(-2.5, 2.5), R(-0.3, 0.6), R(-1, 1), 0, 0, 0, R(1.2, 2.4), R(0.8, 1.4), R(1, 1.8)),
        color: '#ffffff',
      });
    const cl: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      merge(parts),
      vmat({ transparent: true, opacity: 0.85, roughness: 1, fog: false }),
    );
    cl.position.set(R(-40, 40), R(24, 34), R(-40, 10));
    cl.userData.speed = R(0.004, 0.01);
    stage.root.add(cl);
    stage.clouds.push(cl);
  }
  const rg: THREE.BufferGeometry = new THREE.BufferGeometry();
  const rp: Float32Array<ArrayBuffer> = new Float32Array(300 * 6);
  for (let i: number = 0; i < 300; i++) {
    const x: number = R(-w, w),
      y: number = R(0, 12),
      z: number = R(-d, d) * 1.5;
    rp.set([x, y, z, x, y + 0.5, z], i * 6);
  }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  stage.particles.rain = new THREE.LineSegments(
    rg,
    new THREE.LineBasicMaterial({ color: 0xbfd8f0, transparent: true, opacity: 0.55 }),
  );
  stage.particles.rain.visible = false;
  stage.root.add(stage.particles.rain);
  stage.particles.snow = snowPoints(Math.max(w, d) * 1.6);
  stage.root.add(stage.particles.snow);
  stage.sun.position.set(16, 22, 10);
}
export function updatePasture(): void {
  const res: any = state.result,
    t: any = state.t;
  const S: any = res!.series;
  const G: any = S.grass[t],
    T: any = S.temp[t],
    rain: any = S.rain[t];
  const se: any = seasonAt(S, t);
  applySeason(se);
  const pads: any = S.paddocks[t];
  const seasonC: THREE.Color = grassColour(se);
  plantMeshes.forEach(m => {
    if (m.userData.isTufts) {
      const gi: any = pads[m.userData.cell] || G;
      m.scale.y = clamp((gi - GRASS.stub) / 1800, 0.12, 2.0);
      const seed: number = clamp((gi - GRASS.p3) / 1200, 0, 1),
        bare: number = clamp((GRASS.bare + 300 - gi) / 600, 0, 1);
      m.material.color
        .copy(seasonC)
        .lerp(col('#d8b860'), seed * 0.7 * (1 - se.snow))
        .lerp(col('#a89270'), bare * 0.6);
    }
  });
  const occ: any = S.occupied[t];
  if (occ !== stage.lastOcc) {
    stage.lastOcc = occ;
    const b: any = cellBounds(occ);
    fish.forEach(g => {
      const u: any = g.userData;
      if (
        u.fxLock ||
        u.bees ||
        u.kind === 'static' ||
        u.sp.coop ||
        u.sp.tags.includes('hutch') ||
        u.sp.tags.includes('cat')
      )
        return;
      g.position.x = R(b.x0, b.x1);
      g.position.z = R(b.z0, b.z1);
    });
  }
  stage.sun.intensity = 2.1 * (rain > 15 ? 0.4 : 1) * (isDark() ? 0.8 : 1);
  stage.hemi.intensity = rain > 15 ? 0.6 : 0.5;
  paintSky();
  stage.clouds.forEach((cl: any) => (cl.material.opacity = rain > 15 ? 0.95 : 0.75));
  stage.ratN = S.rodents
              ? S.rodents[t] < 15
                ? 0
                : Math.min(stage.rats.length, Math.round((S.rodents[t] - 8) / 6))
              : 0;
  stage.rats.forEach((g: any, i: number) => {
    if (!g.userData.fxLock) g.visible = i < stage.ratN;
  });
  stage.hayBales.forEach((b: any) => (b.visible = T < 8 || state.cond.pasture.feed === 'always'));
  const atk: any = S.attack ? S.attack[t] : -1;
  stage.predatorFigs.forEach((g: any, c: any) => {
    const was: any = g.visible;
    g.visible = atk === c;
    if (g.visible && !was) {
      g.userData.pred.t = 0;
      g.userData.pred.side = stage.rng() < 0.5 ? 1 : -1;
    }
  });
  if (stage.hawk) {
    const poultry: boolean = Object.keys(state.stock.pasture).some(
      id => PA[id] && PA[id].tags.includes('poultry') && (state.stock.pasture as any)[id] > 0,
    );
    const show: boolean = atk === 0 && poultry;
    if (show && !stage.hawk.visible) stage.hawk.userData.t = 0;
    stage.hawk.visible = show;
  }
  const counts: Record<string, any> = {};
  fish.forEach(g => {
    const id: any = g.userData.id;
    const alive: any = S.alive[id] ? S.alive[id][t] : 0;
    counts[id] = alive;
    const sp: any = g.userData.sp;
    const cap: number = sp.au >= 1 ? 8 : sp.au >= 0.2 ? 16 : 20;
    g.visible = g.userData.i < Math.min(alive, cap);
  });
  Object.entries(speciesMat).forEach(([k, m]) => {
    if (k.startsWith('a:')) {
      const id: string = k.slice(2);
      const H: any = S.health[id] ? S.health[id][t] : 1;
      m.color = col('#ffffff').lerp(col('#6a6a6a'), clamp(1 - H, 0, 1) * 0.7);
    }
  });
  $('#scene-labels').replaceChildren(
    ...Object.entries(counts).map(([id, n]) =>
      el('span', {}, el('i', { style: `background:${colorFor(id)}` }), `${PA[id].name} ${n}`),
    ),
  );
}
