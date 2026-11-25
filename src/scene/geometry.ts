import * as THREE from 'three';

import { GEO, col, stage } from './stage';
import { clamp } from '../sim/util';

export const unit = {
  cyl: () => GEO.cyl || (GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 7).translate(0, 0.5, 0)),
  cone: () =>
    GEO.cone || (GEO.cone = new THREE.CylinderGeometry(0.4, 1, 1, 7).translate(0, 0.5, 0)),
  taper: () =>
    GEO.taper || (GEO.taper = new THREE.CylinderGeometry(0.15, 1, 1, 6).translate(0, 0.5, 0)),
  sph: () => GEO.sph || (GEO.sph = new THREE.SphereGeometry(1, 10, 8)),
  lowsph: () => GEO.lowsph || (GEO.lowsph = new THREE.SphereGeometry(1, 6, 5)),
  disc: () => GEO.disc || (GEO.disc = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2)),
  ring: () => GEO.ring || (GEO.ring = new THREE.TorusGeometry(1, 0.03, 5, 14).rotateX(Math.PI / 2)),
};
// leaf: grows along +Y from origin, width along X, positive bend droops (toward +Z in local space, which maps to "down" once laid outward)
export function leaf(len: number, w: number, bend = 0.3, twist = 0, segs = 7, crease = 0.15) {
  const key = `L${len}|${w}|${bend}|${twist}|${segs}|${crease}`;
  if (GEO[key]) return GEO[key];
  const pos = [],
    uv = [],
    idx = [];
  segs = Math.max(segs, 6);
  const NC = 5;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs,
      y = len * t,
      z0 = bend * len * t * t,
      hw = (w / 2) * Math.sin(Math.PI * Math.pow(t, 0.65)) * (1 - 0.08 * t),
      ph = twist * t;
    for (let k = 0; k < NC; k++) {
      const f = (k / (NC - 1)) * 2 - 1,
        x = f * hw,
        zz = -crease * hw * (1 - f * f) - 0.04 * hw * f * f;
      const xr = x * Math.cos(ph) - zz * Math.sin(ph),
        zr = zz * Math.cos(ph) + x * Math.sin(ph);
      pos.push(xr, y, z0 + zr);
      uv.push(x / (w || 1) + 0.5, t);
    }
    if (i < segs) {
      for (let k = 0; k < NC - 1; k++) {
        const b = i * NC + k;
        idx.push(b, b + NC, b + 1, b + 1, b + NC, b + NC + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute(
    'leafMask',
    new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(1), 1),
  );
  return (GEO[key] = g);
}
export function shape(points: any) {
  const s = new THREE.Shape();
  points.forEach((p: any, i: any) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
  return new THREE.ShapeGeometry(s);
}
export function merge(parts: any) {
  const pos: any[] = [],
    nor: any[] = [],
    uv: any[] = [],
    cl: any[] = [],
    lf: any[] = [];
  const v = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  parts.forEach(({ geo, m, color }: any) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv,
      vc = color == null ? g.attributes.color : null;
    const isLeaf = !!g.attributes.leafMask,
      thick = isLeaf ? 0.4 + stage.rng() * 0.6 : 0;
    let c = color == null ? null : color.isColor ? color : col(color);
    if (c && isLeaf) {
      const j = 0.86 + stage.rng() * 0.22;
      c = c.clone().multiplyScalar(j);
      c.g *= 0.97 + stage.rng() * 0.06;
    }
    nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      if (n) {
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        nor.push(v.x, v.y, v.z);
      } else nor.push(0, 1, 0);
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      if (vc) cl.push(vc.getX(i), vc.getY(i), vc.getZ(i));
      else cl.push(c.r, c.g, c.b);
      lf.push(thick);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('aLeaf', new THREE.Float32BufferAttribute(lf, 1));
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  return out;
}
export const vmat = (opts = {}) =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
    metalness: 0,
    side: THREE.DoubleSide,
    ...opts,
  });
// dome normals: tilt leaf normals toward the outward direction from the plant's centre (raised a little), so a plant lights like a soft canopy instead of a heap of flat cards
export function domeNormals(g: any, k: number) {
  g.computeBoundingBox();
  const b = g.boundingBox,
    cx = (b.min.x + b.max.x) / 2,
    cy = b.min.y + (b.max.y - b.min.y) * 0.45,
    cz = (b.min.z + b.max.z) / 2,
    R = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) || 1;
  const p = g.attributes.position,
    n = g.attributes.normal,
    lf = g.attributes.aLeaf,
    cl = g.attributes.color;
  const v = new THREE.Vector3(),
    d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    if (!lf || lf.getX(i) <= 0) continue;
    d.set(p.getX(i) - cx, p.getY(i) - cy + R * 0.45, p.getZ(i) - cz).normalize();
    v.set(n.getX(i), n.getY(i), n.getZ(i));
    if (v.dot(d) < 0) v.negate();
    v.lerp(d, k).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    if (cl) {
      const r = Math.hypot(p.getX(i) - cx, (p.getY(i) - cy) * 0.8, p.getZ(i) - cz) / (R * 0.5);
      const ao =
        0.62 +
        0.38 * clamp(r, 0, 1) * clamp(0.6 + (p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1), 0, 1);
      cl.setXYZ(i, cl.getX(i) * ao, cl.getY(i) * ao, cl.getZ(i) * ao);
    }
  }
  n.needsUpdate = true;
  if (cl) cl.needsUpdate = true;
}
