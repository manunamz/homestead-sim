import * as THREE from 'three';

import { GEO, col } from './stage';
import { clamp } from '../sim/util';

// scene units per metre for animals (symbolic scale: the paddock is drawn at a fixed size)
function legGeo(len: number, r: number, hoofC: string, c: string, o: any, hind: any) {
  const key =
    'leg' + len.toFixed(3) + r.toFixed(3) + hoofC + c + ((o && o.coat) || '') + (hind ? 'h' : '');
  if (GEO[key]) return GEO[key];
  const hc = hoofC || '#2a2420';
  const fl = o && o.wool ? 0.7 : 1;
  const st = hind
    ? [
        [0, r * 1.6, r * 3.4 * fl, r * 2.0 * fl],
        [r * 0.2, r * 0.2, r * 3.0 * fl, r * 1.8 * fl],
        [r * 0.6, -len * 0.16, r * 2.1, r * 1.6],
        [r * 0.9, -len * 0.36, r * 1.3, r * 1.1],
        [-len * 0.06, -len * 0.5, r * 1.0, r * 0.95],
        [-len * 0.13, -len * 0.58, r * 1.05, r * 0.95],
        [-len * 0.12, -len * 0.7, r * 0.78, r * 0.76],
        [-len * 0.1, -len * 0.86, r * 0.92, r * 0.9],
        [-len * 0.07, -len * 0.93, r * 0.82, r * 0.8],
        [-len * 0.06, -len * 0.96, r * 1.0, r * 1.0],
        [-len * 0.05, -len, r * 1.1, r * 1.1],
      ]
    : [
        [0, r * 1.6, r * 3.0 * fl, r * 1.9 * fl],
        [0, r * 0.2, r * 2.6 * fl, r * 1.7 * fl],
        [0, -len * 0.14, r * 1.7, r * 1.45],
        [0, -len * 0.42, r * 1.05, r * 1.0],
        [0, -len * 0.5, r * 1.15, r * 1.1],
        [0, -len * 0.6, r * 0.82, r * 0.8],
        [0, -len * 0.8, r * 0.78, r * 0.76],
        [0, -len * 0.86, r * 0.95, r * 0.92],
        [0, -len * 0.92, r * 0.82, r * 0.8],
        [0, -len * 0.95, r * 1.0, r * 1.0],
        [0, -len, r * 1.12, r * 1.1],
      ];
  const g = loft(st, {
    seg: 14,
    sub: 3,
    sq: 2,
    ao: 0.25,
    paint: (x: any, y: number, z: any) =>
      y < -len * 0.93
        ? hc
        : o && o.coat
          ? coat(o, 'leg', x, y, z, { len, yb: 0, hx: 0, hy: 0 }) || c
          : c,
    color: c,
  });
  return (GEO[key] = g);
}

// ---------- smooth swept bodies ----------
// loft: sweep a superellipse cross-section along a 2D path in the XY plane. stations: [x,y,ry,rz] (ry across the path in XY, rz sideways).
// paint(x,y,z) gives each vertex a coat colour; bump(x,y,z) roughens the surface (wool).
export const snoise = (x: number, y: number, z: number) =>
  Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.cos(y * 2.1 + x * 0.7) +
  0.5 * Math.sin(z * 2.9 - y * 1.1 + Math.cos(x * 2.3)) +
  0.25 * Math.sin(x * 5.1 + y * 4.3 + z * 3.7);
export function loft(
  st: any,
  { seg = 18, sub = 4, sq = 2.2, paint = null, bump = null, color = '#888888', ao = 0 }: any = {},
) {
  const P: any[] = [];
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[Math.max(0, i - 1)],
      b = st[i],
      c = st[i + 1],
      d = st[Math.min(st.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub,
        t2 = t * t,
        t3 = t2 * t;
      P.push(
        b.map(
          (_: any, j: any) =>
            0.5 *
            (2 * b[j] +
              (-a[j] + c[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
              (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3),
        ),
      );
    }
  }
  P.push(st[st.length - 1].slice());
  const pos: any[] = [],
    cl: any[] = [],
    idx = [];
  const base = col(color);
  const e = 2 / sq;
  const pw = (v: any) => Math.sign(v) * Math.pow(Math.abs(v), e);
  P.forEach((p, i) => {
    const q = P[Math.min(P.length - 1, i + 1)],
      o = P[Math.max(0, i - 1)];
    let tx = q[0] - o[0],
      ty = q[1] - o[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const nx = -ty,
      ny = tx;
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2,
        cu = pw(Math.cos(th)),
        sv = pw(Math.sin(th));
      let x = p[0] + nx * p[2] * cu,
        y = p[1] + ny * p[2] * cu,
        z = p[3] * sv;
      if (bump) {
        const f = 1 + bump(x, y, z);
        x = p[0] + (x - p[0]) * f;
        y = p[1] + (y - p[1]) * f;
        z *= f;
      }
      pos.push(x, y, z);
      const cc = paint ? col(paint(x, y, z, i / (P.length - 1)) || color) : base.clone();
      if (ao) {
        const vy = ny * cu;
        const f = 1 - ao + ao * clamp(0.5 + 0.6 * vy, 0, 1);
        cc.multiplyScalar(f);
      }
      cl.push(cc.r, cc.g, cc.b);
    }
  });
  for (let i = 0; i < P.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j,
        b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  // close both ends with a fan to the end centres
  [
    [0, P[0]],
    [P.length - 1, P[P.length - 1]],
  ].forEach(([ri, p], end) => {
    const ci = pos.length / 3;
    pos.push(p[0], p[1], 0);
    const cc = paint ? col(paint(p[0], p[1], 0, end) || color) : base;
    cl.push(cc.r, cc.g, cc.b);
    for (let j = 0; j < seg; j++) {
      const a = ri * (seg + 1) + j;
      if (end) idx.push(a, a + 1, ci);
      else idx.push(a + 1, a, ci);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  g.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2),
  );
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// torso profiles: [x/L, y/H offset, ry/H, rz/W] from rump to brisket
export const TORSO: Record<string, any> = {
  cattle: [
    [-0.56, 0.16, 0.06, 0.08],
    [-0.545, 0.15, 0.2, 0.26],
    [-0.5, 0.12, 0.34, 0.44],
    [-0.4, 0.07, 0.46, 0.58],
    [-0.2, 0, 0.53, 0.56],
    [0.05, -0.04, 0.55, 0.55],
    [0.28, -0.02, 0.52, 0.5],
    [0.42, -0.05, 0.48, 0.42],
    [0.5, -0.08, 0.36, 0.32],
    [0.545, -0.07, 0.15, 0.15],
    [0.56, -0.07, 0.04, 0.04],
  ],
  horse: [
    [-0.43, -0.02, 0.12, 0.14],
    [-0.41, 0.02, 0.3, 0.32],
    [-0.34, 0.07, 0.43, 0.42],
    [-0.24, 0.07, 0.46, 0.44],
    [-0.12, -0.02, 0.46, 0.44],
    [0.12, -0.02, 0.46, 0.43],
    [0.3, 0.07, 0.45, 0.38],
    [0.42, 0.05, 0.34, 0.3],
    [0.48, 0.01, 0.14, 0.15],
  ],
  sheep: [
    [-0.55, 0.04, 0.06, 0.07],
    [-0.53, 0.04, 0.216, 0.25200000000000006],
    [-0.46, 0.03, 0.46, 0.5],
    [-0.22, 0, 0.56, 0.6],
    [0.08, 0, 0.56, 0.6],
    [0.32, 0.02, 0.5, 0.52],
    [0.48, 0.02, 0.36, 0.38],
    [0.55, 0.01, 0.16, 0.18],
    [0.58, 0.01, 0.04, 0.04],
  ],
  goat: [
    [-0.55, 0.12, 0.05, 0.06],
    [-0.53, 0.12, 0.18000000000000002, 0.216],
    [-0.46, 0.08, 0.38, 0.36],
    [-0.32, 0.04, 0.46, 0.44],
    [-0.08, -0.04, 0.5, 0.5],
    [0.18, -0.02, 0.48, 0.46],
    [0.38, 0.06, 0.42, 0.36],
    [0.53, 0.01, 0.2, 0.2],
    [0.57, 0.01, 0.05, 0.05],
  ],
  pig: [
    [-0.56, 0.0, 0.07, 0.07],
    [-0.54, 0.0, 0.25200000000000006, 0.25200000000000006],
    [-0.47, 0, 0.44, 0.46],
    [-0.22, -0.03, 0.53, 0.56],
    [0.14, -0.03, 0.53, 0.56],
    [0.4, 0, 0.46, 0.47],
    [0.55, 0, 0.26, 0.28],
  ],
  cat: [
    [-0.54, 0.02, 0.06, 0.06],
    [-0.5, 0.02, 0.26, 0.28],
    [-0.4, 0.02, 0.4, 0.42],
    [-0.2, 0.03, 0.4, 0.42],
    [0.05, 0, 0.42, 0.42],
    [0.28, 0, 0.42, 0.4],
    [0.45, 0, 0.34, 0.32],
    [0.53, 0, 0.12, 0.14],
  ],
  dog: [
    [-0.55, 0.08, 0.05, 0.06],
    [-0.53, 0.08, 0.18000000000000002, 0.216],
    [-0.44, 0.06, 0.36, 0.38],
    [-0.2, 0.06, 0.33, 0.36],
    [0.08, 0, 0.44, 0.44],
    [0.3, -0.02, 0.5, 0.46],
    [0.46, 0, 0.4, 0.36],
    [0.55, 0, 0.16, 0.18],
  ],
  rabbit: [
    [-0.55, -0.05, 0.12, 0.14],
    [-0.42, -0.02, 0.56, 0.6],
    [-0.1, 0, 0.52, 0.54],
    [0.2, 0.02, 0.4, 0.42],
    [0.42, 0.04, 0.3, 0.32],
    [0.52, 0.04, 0.12, 0.14],
  ],
};
// coat colours by region; part is 'body', 'neck', 'head' or 'leg'; h is the head/limb context
export function coat(o: any, part: string, x: number, y: number, z: number, h: any) {
  const c = o.coat,
    base = o.c,
    n = snoise(x * 2.4, y * 2.4, z * 2.4);
  const belly = part === 'body' && y < h.yb - o.H * 0.3,
    low = part === 'leg' && y < -h.len * 0.55;
  switch (c) {
    case 'hereford':
      if (part === 'head')
        return Math.abs(z) < o.headW * 0.33 || x > h.hx + o.headL * 0.55 || y > h.hy + o.headH * 0.2
          ? '#f2ebe0'
          : '#7a2e1c';
      if (part === 'neck') return y < h.hy * 0.35 && x > h.hx * 0.2 ? '#efe7da' : '#7a2e1c';
      if (belly) return '#ece3d4';
      if (low) return '#e8dfd0';
      return '#7a2e1c';
    case 'holstein':
      if (part === 'head')
        return Math.abs(z) < o.headW * 0.14 && y > h.hy - o.headH * 0.1
          ? '#f4f1ea'
          : x > h.hx + o.headL * 0.78
            ? '#3a2e2e'
            : '#161414';
      if (low) return '#f4f1ea';
      return n > 0.25 ? '#161414' : '#f4f1ea';
    case 'angus':
      return part === 'head' && x > h.hx + o.headL * 0.85 ? '#2e2826' : '#1c1a18';
    case 'suffolk':
      if (part === 'leg' && y > -h.len * 0.3) return '#e2d8c2';
      if (part === 'head' || part === 'leg') return '#211e1b';
      if (part === 'neck') return y > h.hy * 0.55 ? '#211e1b' : '#e6dcc6';
      return belly ? '#c9bba0' : n > 0.6 ? '#dcd1b8' : '#ebe3cf';
    case 'saanen':
      return part === 'head' && x > h.hx + o.headL * 0.85 ? '#e8c0b4' : '#f2efe6';
    case 'nubian':
      if (part === 'head' && x > h.hx + o.headL * 0.7) return '#d8c0b0';
      return n > 0.55 ? '#f0e8dc' : '#8a5a36';
    case 'boer':
      return part === 'head' || (part === 'neck' && y > h.hy * 0.5) ? '#8a4a2a' : '#f2ede2';
    case 'brushgoat':
      if (part === 'body' && y > h.yb + o.H * 0.42 && Math.abs(z) < o.W * 0.08) return '#2a2018';
      if (belly || low) return '#e8dcc8';
      return n > 0.7 ? '#8a6038' : '#b0804e';
    case 'bay':
      if (part === 'head')
        return Math.abs(z) < o.headW * 0.12 && y > h.hy - o.headH * 0.15
          ? '#f0e8e0'
          : x > h.hx + o.headL * 0.85
            ? '#2a1a12'
            : '#7a3f1f';
      if (low) return '#1e140e';
      return '#7a3f1f';
    case 'donkey':
      if (part === 'head')
        return x > h.hx + o.headL * 0.7 || (Math.abs(z) < o.headW * 0.1 && y < h.hy)
          ? '#e8e4dc'
          : '#8e8a84';
      if (belly) return '#e2ded6';
      if (part === 'body' && y > h.yb + o.H * 0.45 && Math.abs(z) < o.W * 0.06) return '#4a4642';
      return '#8e8a84';
    case 'mule':
      if (part === 'head' && x > h.hx + o.headL * 0.7) return '#d8c8b0';
      if (belly) return '#c8b49a';
      return '#6a4a34';
    case 'pig':
      return n > 0.8 ? '#e2a89c' : '#efc0b4';
    case 'fawn':
      return n > 0.7 ? '#cbb48a' : '#d9c39a';
    case 'llama':
      return n > 0.45 ? '#f2ece0' : '#9a7a58';
    case 'cream':
      return part === 'head' && x > h.hx + o.headL * 0.85
        ? '#3a3430'
        : n > 0.8
          ? '#e4dccb'
          : '#efe9dc';
    case 'tabby':
    case 'greytabby': {
      const og = c === 'tabby',
        base2 = og ? '#d98f45' : '#8c8478',
        dark = og ? '#b0622a' : '#4a443c',
        pale = og ? '#f6ead8' : '#d8d0c4';
      if (belly || low) return pale;
      if (part === 'head') {
        if (x > h.hx + o.headL * 0.5 && y < h.hy) return pale;
        return Math.sin(z * 150) > 0.55 && y > h.hy ? dark : base2;
      }
      return Math.sin(x * 48 + n * 1.5) > 0.4 ? dark : base2;
    }
    case 'tuxedo':
      if (part === 'head')
        return Math.abs(z) < o.headW * 0.16 && x > h.hx + o.headL * 0.3 ? '#f2efe8' : '#1c1a1a';
      if (low || belly || (part === 'neck' && y < h.hy * 0.4)) return '#f2efe8';
      return '#1c1a1a';
    case 'agouti':
      return belly ? '#e0d6c6' : n > 0.6 ? '#7a6a56' : '#8a7a66';
    case 'dutch':
      if (part === 'head') return Math.abs(z) < o.headW * 0.18 ? '#f4f0ea' : '#2a2422';
      if (part === 'body') return x > o.L * 0.05 ? '#f4f0ea' : '#2a2422';
      return '#f4f0ea';
    default:
      return base;
  }
}
// tails: curved, tapering tubes swept along a path from the dock (x back is negative), one shape per kind of animal
export function tailGeos(T: any, cBase: any) {
  const len = T.len,
    r = T.r || 0.03,
    c = T.c || cBase,
    hc = T.hairC || c,
    out: any[] = [];
  const tube = (pts: any, col: any, opts = {}) =>
    out.push(
      loft(
        pts.map(([x, y, ry, rz]: any) => [x * len, y * len, ry, rz]),
        { seg: 10, sub: 4, color: col, ...opts },
      ),
    );
  const hair = (x: number, y: number, z: number) => r * 0.18 * Math.sin(z * 260 + y * 40) * Math.cos(x * 90);
  switch (T.style || 'hang') {
    case 'horse':
      tube(
        [
          [0.03, 0.02, r * 1.3, r * 1.2],
          [-0.06, -0.01, r * 1.25, r * 1.15],
          [-0.13, -0.1, r * 1.0, r * 0.95],
          [-0.17, -0.2, r * 0.7, r * 0.65],
        ],
        c,
      );
      tube(
        [
          [-0.02, 0.02, r * 1.2, r * 1.1],
          [-0.12, -0.06, r * 2.2, r * 1.5],
          [-0.2, -0.25, r * 2.8, r * 1.6],
          [-0.22, -0.55, r * 2.7, r * 1.5],
          [-0.19, -0.85, r * 2.1, r * 1.2],
          [-0.16, -1.0, r * 0.9, r * 0.6],
          [-0.15, -1.04, r * 0.2, r * 0.2],
        ],
        hc,
        { bump: hair },
      );
      break;
    case 'flag':
      tube(
        [
          [0.03, 0, r * 1.3, r * 1.1],
          [-0.12, 0.2, r * 1.3, r * 1.0],
          [-0.12, 0.55, r * 1.0, r * 0.75],
          [-0.06, 0.88, r * 0.6, r * 0.45],
          [-0.03, 0.98, r * 0.15, r * 0.15],
        ],
        c,
      );
      break;
    case 'curl': {
      const pts = [[0.03, 0, r * 1.2, r * 1.2]];
      for (let i = 1; i <= 14; i++) {
        const th = (i / 14) * Math.PI * 2.4,
          rad = 0.28;
        pts.push([
          -0.12 - rad * Math.sin(th) * 0.9 - i * 0.012,
          rad * (1 - Math.cos(th)) * 0.9,
          r * (1.15 - i * 0.04),
          r * (1.15 - i * 0.04),
        ]);
      }
      tube(pts, c);
      break;
    }
    case 'plume':
      tube(
        [
          [0.03, 0, r, r],
          [-0.22, 0.04, r * 1.7, r * 1.5],
          [-0.42, 0.3, r * 2.4, r * 2.1],
          [-0.42, 0.66, r * 2.2, r * 2.0],
          [-0.26, 0.9, r * 1.4, r * 1.2],
          [-0.12, 0.97, r * 0.3, r * 0.3],
        ],
        c,
        { bump: (x: number, y: number, z: number) => r * 0.35 * Math.max(0, snoise(x * 60, y * 60, z * 60)) },
      );
      break;
    case 'cat':
      tube(
        [
          [0.03, 0, r, r],
          [-0.3, 0.08, r, r],
          [-0.48, 0.38, r * 0.95, r * 0.95],
          [-0.44, 0.74, r * 0.9, r * 0.9],
          [-0.3, 0.95, r * 0.75, r * 0.75],
          [-0.22, 1.0, r * 0.3, r * 0.3],
        ],
        c,
      );
      break;
    case 'bob':
      tube(
        [
          [0.04, 0.0, r * 0.6, r * 0.6],
          [-0.15, -0.05, r * 2.2, r * 2.0],
          [-0.45, -0.1, r * 2.0, r * 1.8],
          [-0.62, -0.12, r * 0.4, r * 0.4],
        ],
        c,
        { bump: (x: number, y: number, z: number) => r * 0.25 * Math.max(0, snoise(x * 90, y * 90, z * 90)) },
      );
      break;
    default:
      tube(
        [
          [0.03, 0.03, r * 1.5, r * 1.4],
          [-0.07, -0.02, r * 1.35, r * 1.3],
          [-0.1, -0.22, r * 1.05, r * 1.0],
          [-0.1, -0.55, r * 0.8, r * 0.78],
          [-0.08, -0.82, r * 0.6, r * 0.6],
          [-0.07, -0.9, r * 0.4, r * 0.4],
        ],
        c,
      );
      if (T.tuft)
        tube(
          [
            [-0.075, -0.78, r * 0.55, r * 0.55],
            [-0.07, -0.88, r * 2.0, r * 1.7],
            [-0.065, -1.0, r * 2.1, r * 1.8],
            [-0.06, -1.08, r * 0.5, r * 0.5],
          ],
          hc,
          { bump: hair },
        );
  }
  return out;
}
