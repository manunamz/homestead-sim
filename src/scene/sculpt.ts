import * as THREE from 'three';

import { col } from './stage';
import { clamp } from '../sim/util';

// sculpted bodies: signed-distance primitives smoothly unioned into one surface, meshed with surface nets
// Approach after threejs-procedural-animals (MIT, majidmanzarpour): no separate limbs glued on, so there are no seams at joints.
const sdEll = (px: number, py: number, pz: number, P: any): number => {
  const z: number = pz - P.c[2];
  let x: number = px - P.c[0],
    y: number = py - P.c[1];
  if (P.rz) {
    const c: number = Math.cos(-P.rz),
      s2: number = Math.sin(-P.rz);
    const x2: number = x * c - y * s2;
    y = x * s2 + y * c;
    x = x2;
  }
  const r: any = P.r;
  const k0: number = Math.hypot(x / r[0], y / r[1], z / r[2]),
    k1: number = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(r[0], r[1], r[2]);
};
const sdCap = (px: number, py: number, pz: number, P: any): number => {
  const [ax, ay, az] = P.a,
    bx: number = P.b[0] - ax,
    by: number = P.b[1] - ay,
    bz: number = P.b[2] - az,
    qx: number = px - ax,
    qy: number = py - ay,
    qz: number = pz - az;
  const h: number = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(qx - bx * h, qy - by * h, qz - bz * h) - (P.ra + (P.rb - P.ra) * h);
};
const sdPrim = (x: any, y: any, z: any, P: any): number => (P.t === 'e' ? sdEll(x, y, z, P) : sdCap(x, y, z, P));
function sdfField(prims: any, k: any): any {
  return (x: any, y: any, z: any): number => {
    let d: number = 1e9;
    for (const P of prims) {
      const di: number = sdPrim(x, y, z, P),
        kk: any = P.k ?? k;
      if (d >= 1e8) d = di;
      else {
        const h: number = clamp(0.5 + (0.5 * (di - d)) / kk, 0, 1);
        d = di + (d - di) * h - kk * h * (1 - h);
      }
    }
    return d;
  };
}
// surface nets: one vertex per surface-crossing cell (average of edge crossings), quads across each crossing edge
function surfaceNets(f: any, bmin: any, bmax: any, cell: number): any {
  const nx: number = Math.ceil((bmax[0] - bmin[0]) / cell) + 1,
    ny: number = Math.ceil((bmax[1] - bmin[1]) / cell) + 1,
    nz: number = Math.ceil((bmax[2] - bmin[2]) / cell) + 1;
  const V: Float32Array<ArrayBuffer> = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  for (let k: number = 0; k < nz; k++)
    for (let j: number = 0; j < ny; j++)
      for (let i: number = 0; i < nx; i++)
        V[id(i, j, k)] = f(bmin[0] + i * cell, bmin[1] + j * cell, bmin[2] + k * cell);
  const vix: Int32Array<ArrayBuffer> = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cid = (i: number, j: number, k: number): number => i + (nx - 1) * (j + (ny - 1) * k);
  const pos: any[] = [];
  const C8: number[][] = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ],
    E12: number[][] = [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ];
  for (let k: number = 0; k < nz - 1; k++)
    for (let j: number = 0; j < ny - 1; j++)
      for (let i: number = 0; i < nx - 1; i++) {
        const v: number[] = C8.map(([a, b, c]) => V[id(i + a, j + b, k + c)]);
        let inside: number = 0;
        v.forEach(x => {
          if (x < 0) inside++;
        });
        if (inside === 0 || inside === 8) continue;
        let sx: number = 0,
          sy: number = 0,
          sz: number = 0,
          n: number = 0;
        E12.forEach(([e0, e1]) => {
          const a: number = v[e0],
            b: number = v[e1];
          if (a < 0 === b < 0) return;
          const t: number = a / (a - b);
          const p0: number[] = C8[e0],
            p1: number[] = C8[e1];
          sx += p0[0] + (p1[0] - p0[0]) * t;
          sy += p0[1] + (p1[1] - p0[1]) * t;
          sz += p0[2] + (p1[2] - p0[2]) * t;
          n++;
        });
        vix[cid(i, j, k)] = pos.length / 3;
        pos.push(
          bmin[0] + (i + sx / n) * cell,
          bmin[1] + (j + sy / n) * cell,
          bmin[2] + (k + sz / n) * cell,
        );
      }
  const idx: any[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (!flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k: number = 1; k < nz - 1; k++)
    for (let j: number = 1; j < ny - 1; j++)
      for (let i: number = 0; i < nx - 1; i++) {
        const a: number = V[id(i, j, k)],
          b: number = V[id(i + 1, j, k)];
        if (a < 0 === b < 0) continue;
        quad(
          vix[cid(i, j - 1, k - 1)],
          vix[cid(i, j, k - 1)],
          vix[cid(i, j, k)],
          vix[cid(i, j - 1, k)],
          a < 0,
        );
      }
  for (let k: number = 1; k < nz - 1; k++)
    for (let j: number = 0; j < ny - 1; j++)
      for (let i: number = 1; i < nx - 1; i++) {
        const a: number = V[id(i, j, k)],
          b: number = V[id(i, j + 1, k)];
        if (a < 0 === b < 0) continue;
        quad(
          vix[cid(i - 1, j, k - 1)],
          vix[cid(i - 1, j, k)],
          vix[cid(i, j, k)],
          vix[cid(i, j, k - 1)],
          a < 0,
        );
      }
  for (let k: number = 0; k < nz - 1; k++)
    for (let j: number = 1; j < ny - 1; j++)
      for (let i: number = 1; i < nx - 1; i++) {
        const a: number = V[id(i, j, k)],
          b: number = V[id(i, j, k + 1)];
        if (a < 0 === b < 0) continue;
        quad(
          vix[cid(i - 1, j - 1, k)],
          vix[cid(i, j - 1, k)],
          vix[cid(i, j, k)],
          vix[cid(i - 1, j, k)],
          a < 0,
        );
      }
  return { pos, idx };
}
// build a skinned surface: weights per bone come from how close each primitive of that bone is (soft
// over a blend width), colours from the nearest primitive's part
export function sculptMesh(prims: any, { k, cell, blend, nBones, paint, bump }: any): any {
  const f: any = sdfField(prims, k);
  const bmin: number[] = [1e9, 1e9, 1e9],
    bmax: number[] = [-1e9, -1e9, -1e9];
  prims.forEach((P: any) => {
    const pts: any[][] =
      P.t === 'e'
        ? [
          [P.c[0] - P.r[0] - P.r[1], P.c[1] - P.r[1] - P.r[0], P.c[2] - P.r[2]],
          [P.c[0] + P.r[0] + P.r[1], P.c[1] + P.r[1] + P.r[0], P.c[2] + P.r[2]],
        ]
        : [
          [
              Math.min(P.a[0], P.b[0]) - P.ra,
              Math.min(P.a[1], P.b[1]) - P.ra,
              Math.min(P.a[2], P.b[2]) - P.ra,
          ],
          [
              Math.max(P.a[0], P.b[0]) + P.ra,
              Math.max(P.a[1], P.b[1]) + P.ra,
              Math.max(P.a[2], P.b[2]) + P.ra,
          ],
        ];
    pts.forEach(p => {
      for (let a: number = 0; a < 3; a++) {
        bmin[a] = Math.min(bmin[a], p[a] - cell * 2);
        bmax[a] = Math.max(bmax[a], p[a] + cell * 2);
      }
    });
  });
  const { pos, idx } = surfaceNets(f, bmin, bmax, cell);
  const n: number = pos.length / 3,
    nor: Float32Array<ArrayBuffer> = new Float32Array(n * 3),
    cl: Float32Array<ArrayBuffer> = new Float32Array(n * 3),
    si: Uint16Array<ArrayBuffer> = new Uint16Array(n * 4),
    sw: Float32Array<ArrayBuffer> = new Float32Array(n * 4);
  const e: number = cell * 0.5;
  for (let v: number = 0; v < n; v++) {
    const x: any = pos[v * 3],
      y: any = pos[v * 3 + 1],
      z: any = pos[v * 3 + 2];
    let gx: number = f(x + e, y, z) - f(x - e, y, z),
      gy: number = f(x, y + e, z) - f(x, y - e, z),
      gz: number = f(x, y, z + e) - f(x, y, z - e);
    const gl: number = Math.hypot(gx, gy, gz) || 1;
    gx /= gl;
    gy /= gl;
    gz /= gl;
    nor[v * 3] = gx;
    nor[v * 3 + 1] = gy;
    nor[v * 3 + 2] = gz;
    const ds: any = prims.map((P: any) => sdPrim(x, y, z, P));
    let best: number = 0;
    ds.forEach((d: number, i: number) => {
      if (d < ds[best]) best = i;
    });
    const bw: Float32Array<any> = new Float32Array(nBones);
    ds.forEach((d: number, i: any) => {
      bw[prims[i].bone] += Math.exp(-(d - ds[best]) / blend);
    });
    const order: number[] = [...bw.keys()].sort((a, b) => bw[b] - bw[a]).slice(0, 4);
    const tot: number = order.reduce((s, b) => s + bw[b], 0) || 1;
    order.forEach((b, j) => {
      si[v * 4 + j] = b;
      sw[v * 4 + j] = bw[b] / tot;
    });
    const c: THREE.Color = col(paint(prims[best], x, y, z));
    const ao: number = 0.62 + 0.38 * clamp(0.5 + 0.6 * gy, 0, 1);
    cl[v * 3] = c.r * ao;
    cl[v * 3 + 1] = c.g * ao;
    cl[v * 3 + 2] = c.b * ao;
    if (bump) {
      const b: any = bump(x, y, z, prims[best]);
      pos[v * 3] += gx * b;
      pos[v * 3 + 1] += gy * b;
      pos[v * 3 + 2] += gz * b;
    }
  }
  return { pos, idx, nor, cl, si, sw };
}
// join the sculpted surface with small rigid extras (ears, horns, eyes, tail hair) into one skinned geometry
export function joinSkinned(sc: any, extra: any): THREE.BufferGeometry {
  const pos: any[] = [...sc.pos],
    nor: any[] = [...sc.nor],
    cl: any[] = [...sc.cl],
    si: any[] = [...sc.si],
    sw: any[] = [...sc.sw],
    uv: any[] = new Array((sc.pos.length / 3) * 2).fill(0);
  const idx: any[] = [...sc.idx];
  const base: number = sc.pos.length / 3;
  if (extra) {
    const ep: any = extra.attributes;
    const cnt: any = ep.position.count;
    for (let i: number = 0; i < cnt; i++) {
      pos.push(ep.position.getX(i), ep.position.getY(i), ep.position.getZ(i));
      nor.push(ep.normal.getX(i), ep.normal.getY(i), ep.normal.getZ(i));
      cl.push(ep.color.getX(i), ep.color.getY(i), ep.color.getZ(i));
      for (let j: number = 0; j < 4; j++) {
        si.push(ep.skinIndex.array[i * 4 + j]);
        sw.push(ep.skinWeight.array[i * 4 + j]);
      }
      uv.push(0, 0);
      idx.push(base + i);
    }
  }
  const g: THREE.BufferGeometry = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}
