import * as THREE from 'three';

import { GEO, col, stage } from './stage';
import { clamp } from '../sim/util';

export const unit: any = {
  cyl: (): any => GEO.cyl || (GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 7).translate(0, 0.5, 0)),
  cone: (): any =>
    GEO.cone || (GEO.cone = new THREE.CylinderGeometry(0.4, 1, 1, 7).translate(0, 0.5, 0)),
  taper: (): any =>
    GEO.taper || (GEO.taper = new THREE.CylinderGeometry(0.15, 1, 1, 6).translate(0, 0.5, 0)),
  sph: (): any => GEO.sph || (GEO.sph = new THREE.SphereGeometry(1, 10, 8)),
  lowsph: (): any => GEO.lowsph || (GEO.lowsph = new THREE.SphereGeometry(1, 6, 5)),
  disc: (): any => GEO.disc || (GEO.disc = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2)),
  ring: (): any => GEO.ring || (GEO.ring = new THREE.TorusGeometry(1, 0.03, 5, 14).rotateX(Math.PI / 2)),
};
// leaf: grows along +Y from origin, width along X, positive bend droops (toward +Z in local space, which maps to "down" once laid outward)
export function leaf(len: number, w: number, bend: number = 0.3, twist: number = 0, segs: number = 7, crease: number = 0.15): any {
  const key: string = `L${len}|${w}|${bend}|${twist}|${segs}|${crease}`;
  if (GEO[key]) return GEO[key];
  const pos: any[] = [],
    uv: any[] = [],
    idx: any[] = [];
  segs = Math.max(segs, 6);
  const NC: number = 5;
  for (let i: number = 0; i <= segs; i++) {
    const t: number = i / segs,
      y: number = len * t,
      z0: number = bend * len * t * t,
      hw: number = (w / 2) * Math.sin(Math.PI * Math.pow(t, 0.65)) * (1 - 0.08 * t),
      ph: number = twist * t;
    for (let k: number = 0; k < NC; k++) {
      const f: number = (k / (NC - 1)) * 2 - 1,
        x: number = f * hw,
        zz: number = -crease * hw * (1 - f * f) - 0.04 * hw * f * f;
      const xr: number = x * Math.cos(ph) - zz * Math.sin(ph),
        zr: number = zz * Math.cos(ph) + x * Math.sin(ph);
      pos.push(xr, y, z0 + zr);
      uv.push(x / (w || 1) + 0.5, t);
    }
    if (i < segs) {
      for (let k: number = 0; k < NC - 1; k++) {
        const b: number = i * NC + k;
        idx.push(b, b + NC, b + 1, b + 1, b + NC, b + NC + 1);
      }
    }
  }
  const g: THREE.BufferGeometry = new THREE.BufferGeometry();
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
export function shape(points: any): THREE.ShapeGeometry {
  const s: THREE.Shape = new THREE.Shape();
  points.forEach((p: any, i: any) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
  return new THREE.ShapeGeometry(s);
}
export function merge(parts: any): THREE.BufferGeometry {
  const pos: any[] = [],
    nor: any[] = [],
    uv: any[] = [],
    cl: any[] = [],
    lf: any[] = [];
  const v: THREE.Vector3 = new THREE.Vector3(),
    nm: THREE.Matrix3 = new THREE.Matrix3();
  parts.forEach(({ geo, m, color }: any) => {
    const g: any = geo.index ? geo.toNonIndexed() : geo;
    const p: any = g.attributes.position,
      n: any = g.attributes.normal,
      u: any = g.attributes.uv,
      vc: any = color == null ? g.attributes.color : null;
    const isLeaf: boolean = !!g.attributes.leafMask,
      thick: number = isLeaf ? 0.4 + stage.rng() * 0.6 : 0;
    let c: any = color == null ? null : color.isColor ? color : col(color);
    if (c && isLeaf) {
      const j: number = 0.86 + stage.rng() * 0.22;
      c = c.clone().multiplyScalar(j);
      c.g *= 0.97 + stage.rng() * 0.06;
    }
    nm.getNormalMatrix(m);
    for (let i: number = 0; i < p.count; i++) {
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
  const out: THREE.BufferGeometry = new THREE.BufferGeometry();
  out.setAttribute('aLeaf', new THREE.Float32BufferAttribute(lf, 1));
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  return out;
}
export const vmat = (opts = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
    metalness: 0,
    side: THREE.DoubleSide,
    ...opts,
  });
// dome normals: tilt leaf normals toward the outward direction from the plant's centre (raised a
// little), so a plant lights like a soft canopy instead of a heap of flat cards
export function domeNormals(g: any, k: number): void {
  g.computeBoundingBox();
  const b: any = g.boundingBox,
    cx: number = (b.min.x + b.max.x) / 2,
    cy: any = b.min.y + (b.max.y - b.min.y) * 0.45,
    cz: number = (b.min.z + b.max.z) / 2,
    R: number = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) || 1;
  const p: any = g.attributes.position,
    n: any = g.attributes.normal,
    lf: any = g.attributes.aLeaf,
    cl: any = g.attributes.color;
  const v: THREE.Vector3 = new THREE.Vector3(),
    d: THREE.Vector3 = new THREE.Vector3();
  for (let i: number = 0; i < p.count; i++) {
    if (!lf || lf.getX(i) <= 0) continue;
    d.set(p.getX(i) - cx, p.getY(i) - cy + R * 0.45, p.getZ(i) - cz).normalize();
    v.set(n.getX(i), n.getY(i), n.getZ(i));
    if (v.dot(d) < 0) v.negate();
    v.lerp(d, k).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    if (cl) {
      const r: number = Math.hypot(p.getX(i) - cx, (p.getY(i) - cy) * 0.8, p.getZ(i) - cz) / (R * 0.5);
      const ao: number =
        0.62 +
        0.38 * clamp(r, 0, 1) * clamp(0.6 + (p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1), 0, 1);
      cl.setXYZ(i, cl.getX(i) * ao, cl.getY(i) * ao, cl.getZ(i) * ao);
    }
  }
  n.needsUpdate = true;
  if (cl) cl.needsUpdate = true;
}
