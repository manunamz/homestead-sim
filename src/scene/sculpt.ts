import * as THREE from 'three';

import { col } from './stage';
import { clamp } from '../sim/util';

// ---------- sculpted bodies: signed-distance primitives smoothly unioned into one surface, meshed with surface nets ----------
// Approach after threejs-procedural-animals (MIT, majidmanzarpour): no separate limbs glued on, so there are no seams at joints.
const sdEll = (px: number, py: number, pz: number, P: any) => {
  let x = px - P.c[0],
    y = py - P.c[1],
    z = pz - P.c[2];
  if (P.rz) {
    const c = Math.cos(-P.rz),
      s2 = Math.sin(-P.rz);
    const x2 = x * c - y * s2;
    y = x * s2 + y * c;
    x = x2;
  }
  const r = P.r;
  const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]),
    k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(r[0], r[1], r[2]);
};
const sdCap = (px: number, py: number, pz: number, P: any) => {
  const [ax, ay, az] = P.a,
    bx = P.b[0] - ax,
    by = P.b[1] - ay,
    bz = P.b[2] - az,
    qx = px - ax,
    qy = py - ay,
    qz = pz - az;
  const h = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(qx - bx * h, qy - by * h, qz - bz * h) - (P.ra + (P.rb - P.ra) * h);
};
const sdPrim = (x: any, y: any, z: any, P: any) => (P.t === 'e' ? sdEll(x, y, z, P) : sdCap(x, y, z, P));
function sdfField(prims: any, k: any) {
  return (x: any, y: any, z: any) => {
    let d = 1e9;
    for (const P of prims) {
      const di = sdPrim(x, y, z, P),
        kk = P.k ?? k;
      if (d >= 1e8) d = di;
      else {
        const h = clamp(0.5 + (0.5 * (di - d)) / kk, 0, 1);
        d = di + (d - di) * h - kk * h * (1 - h);
      }
    }
    return d;
  };
}
// surface nets: one vertex per surface-crossing cell (average of edge crossings), quads across each crossing edge
function surfaceNets(f: any, bmin: any, bmax: any, cell: number) {
  const nx = Math.ceil((bmax[0] - bmin[0]) / cell) + 1,
    ny = Math.ceil((bmax[1] - bmin[1]) / cell) + 1,
    nz = Math.ceil((bmax[2] - bmin[2]) / cell) + 1;
  const V = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        V[id(i, j, k)] = f(bmin[0] + i * cell, bmin[1] + j * cell, bmin[2] + k * cell);
  const vix = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cid = (i: number, j: number, k: number) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos = [];
  const C8 = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ],
    E12 = [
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
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = C8.map(([a, b, c]) => V[id(i + a, j + b, k + c)]);
        let inside = 0;
        v.forEach(x => {
          if (x < 0) inside++;
        });
        if (inside === 0 || inside === 8) continue;
        let sx = 0,
          sy = 0,
          sz = 0,
          n = 0;
        E12.forEach(([e0, e1]) => {
          const a = v[e0],
            b = v[e1];
          if (a < 0 === b < 0) return;
          const t = a / (a - b);
          const p0 = C8[e0],
            p1 = C8[e1];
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
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (!flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const a = V[id(i, j, k)],
          b = V[id(i + 1, j, k)];
        if (a < 0 === b < 0) continue;
        quad(
          vix[cid(i, j - 1, k - 1)],
          vix[cid(i, j, k - 1)],
          vix[cid(i, j, k)],
          vix[cid(i, j - 1, k)],
          a < 0,
        );
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = V[id(i, j, k)],
          b = V[id(i, j + 1, k)];
        if (a < 0 === b < 0) continue;
        quad(
          vix[cid(i - 1, j, k - 1)],
          vix[cid(i - 1, j, k)],
          vix[cid(i, j, k)],
          vix[cid(i, j, k - 1)],
          a < 0,
        );
      }
  for (let k = 0; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = V[id(i, j, k)],
          b = V[id(i, j, k + 1)];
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
// build a skinned surface: weights per bone come from how close each primitive of that bone is (soft over a blend width), colours from the nearest primitive's part
export function sculptMesh(prims: any, { k, cell, blend, nBones, paint, bump }: any) {
  const f = sdfField(prims, k);
  const bmin = [1e9, 1e9, 1e9],
    bmax = [-1e9, -1e9, -1e9];
  prims.forEach((P: any) => {
    const pts =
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
      for (let a = 0; a < 3; a++) {
        bmin[a] = Math.min(bmin[a], p[a] - cell * 2);
        bmax[a] = Math.max(bmax[a], p[a] + cell * 2);
      }
    });
  });
  const { pos, idx } = surfaceNets(f, bmin, bmax, cell);
  const n = pos.length / 3,
    nor = new Float32Array(n * 3),
    cl = new Float32Array(n * 3),
    si = new Uint16Array(n * 4),
    sw = new Float32Array(n * 4);
  const e = cell * 0.5;
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3],
      y = pos[v * 3 + 1],
      z = pos[v * 3 + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z),
      gy = f(x, y + e, z) - f(x, y - e, z),
      gz = f(x, y, z + e) - f(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl;
    gy /= gl;
    gz /= gl;
    nor[v * 3] = gx;
    nor[v * 3 + 1] = gy;
    nor[v * 3 + 2] = gz;
    const ds = prims.map((P: any) => sdPrim(x, y, z, P));
    let best = 0;
    ds.forEach((d: number, i: number) => {
      if (d < ds[best]) best = i;
    });
    const bw = new Float32Array(nBones);
    ds.forEach((d: number, i: any) => {
      bw[prims[i].bone] += Math.exp(-(d - ds[best]) / blend);
    });
    const order = [...bw.keys()].sort((a, b) => bw[b] - bw[a]).slice(0, 4);
    const tot = order.reduce((s, b) => s + bw[b], 0) || 1;
    order.forEach((b, j) => {
      si[v * 4 + j] = b;
      sw[v * 4 + j] = bw[b] / tot;
    });
    const c = col(paint(prims[best], x, y, z));
    const ao = 0.62 + 0.38 * clamp(0.5 + 0.6 * gy, 0, 1);
    cl[v * 3] = c.r * ao;
    cl[v * 3 + 1] = c.g * ao;
    cl[v * 3 + 2] = c.b * ao;
    if (bump) {
      const b = bump(x, y, z, prims[best]);
      pos[v * 3] += gx * b;
      pos[v * 3 + 1] += gy * b;
      pos[v * 3 + 2] += gz * b;
    }
  }
  return { pos, idx, nor, cl, si, sw };
}
// join the sculpted surface with small rigid extras (ears, horns, eyes, tail hair) into one skinned geometry
export function joinSkinned(sc: any, extra: any) {
  const pos = [...sc.pos],
    nor = [...sc.nor],
    cl = [...sc.cl],
    si = [...sc.si],
    sw = [...sc.sw],
    uv = new Array((sc.pos.length / 3) * 2).fill(0);
  const idx = [...sc.idx];
  let base = sc.pos.length / 3;
  if (extra) {
    const ep = extra.attributes;
    const cnt = ep.position.count;
    for (let i = 0; i < cnt; i++) {
      pos.push(ep.position.getX(i), ep.position.getY(i), ep.position.getZ(i));
      nor.push(ep.normal.getX(i), ep.normal.getY(i), ep.normal.getZ(i));
      cl.push(ep.color.getX(i), ep.color.getY(i), ep.color.getZ(i));
      for (let j = 0; j < 4; j++) {
        si.push(ep.skinIndex.array[i * 4 + j]);
        sw.push(ep.skinWeight.array[i * 4 + j]);
      }
      uv.push(0, 0);
      idx.push(base + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}
