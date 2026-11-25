import * as THREE from 'three';

import { TORSO, coat, snoise, tailGeos } from './body-parts';
import { leaf, unit, vmat } from './geometry';
import { joinSkinned, sculptMesh } from './sculpt';
import { GEO, KA, M, R, col } from './stage';
import { contactShadow, rimMat } from './texture';
import { clamp } from '../sim/util';

export function quad(o: any) {
  const L = o.L,
    Hh = o.H,
    W = o.W,
    lh = o.legH,
    yb = lh + Hh * 0.45;
  const shapeK =
    o.shape ||
    (o.snout
      ? 'pig'
      : o.wool && o.ruminant && !o.topknot && L < 1.6
        ? 'sheep'
        : o.ruminant && L >= 1.8
          ? 'cattle'
          : o.ruminant
            ? 'goat'
            : L < 0.6
              ? 'rabbit'
              : o.mane || L >= 1.6
                ? 'horse'
                : 'dog');
  const a = o.neckAng ?? 0.95,
    nl = o.neckL ?? Hh * 0.45,
    hL = o.headL || L * 0.3,
    hH = o.headH || Hh * 0.5,
    hW = o.headW || W * 0.7,
    hx = Math.cos(a) * nl,
    hy = Math.sin(a) * nl,
    nr = o.neckR || W * 0.3,
    lr = o.legR || W * 0.11,
    legLen = lh + Hh * 0.15;
  const TP = TORSO[shapeK];
  const nX = (L / 2) * 0.8,
    nY = yb + Hh * 0.2,
    tX = TP[1][0] * L + L * 0.01,
    tY = yb + (TP[1][1] + TP[1][2] * 0.8) * Hh;
  const legPos = [
      [L * 0.3, W * 0.28],
      [L * 0.3, -W * 0.28],
      [-L * 0.3, W * 0.28],
      [-L * 0.3, -W * 0.28],
    ],
    kneeT = [0.5, 0.5, 0.55, 0.55];
  // skeleton: root, body, neck, tail, then hip and knee for each leg (front left, front right, hind left, hind right)
  const bones: any[] = [];
  const bone = (parent: any, x: number, y: number, z: number) => {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    bones.push(b);
    return b;
  };
  const root = bone(null, 0, 0, 0),
    body = bone(root, 0, 0, 0),
    neck = bone(root, nX, nY, 0),
    tail = bone(root, tX, tY, 0);
  const hips: any[] = [],
    knees: any[] = [];
  legPos.forEach(([x, z], li) => {
    const h = bone(root, x, legLen, z);
    hips.push(h);
    knees.push(bone(h, 0, -legLen * kneeT[li], 0));
  });
  const key = 'SQ' + JSON.stringify(o);
  let geo = GEO[key];
  if (!geo) {
    const prims: any[] = [];
    const E = (c: any, r: any, bone: number, part: string, rz?: any, k?: any) => prims.push({ t: 'e', c, r, bone, part, rz, k });
    const Cp = (a2: any, b2: any, ra: number, rb: number, bone: number, part: string, k?: any) =>
      prims.push({ t: 'c', a: a2, b: b2, ra, rb, bone, part, k });
    // torso: ellipsoids sampled along the breed's profile, blended into one barrel
    const T = TORSO[shapeK];
    for (let s = 0; s <= 14; s++) {
      const u = (s / 14) * (T.length - 1),
        i = Math.min(T.length - 2, Math.floor(u)),
        f = u - i,
        A = T[i],
        B = T[i + 1];
      const x = (A[0] + (B[0] - A[0]) * f) * L,
        yo = A[1] + (B[1] - A[1]) * f,
        ry = Math.max(0.05, A[2] + (B[2] - A[2]) * f),
        rz = Math.max(0.05, A[3] + (B[3] - A[3]) * f);
      const x0 = T[0][0] * L,
        x1 = T[T.length - 1][0] * L;
      const rx = Math.max(
        L * 0.02,
        Math.min(L * (0.05 + 0.12 * clamp(ry / 0.5, 0, 1)), x - x0 + L * 0.02, x1 - x + L * 0.02),
      );
      E([x, yb + yo * Hh, 0], [rx, ry * Hh, rz * W], 1, 'body', 0, Hh * 0.16);
    }
    // neck and head (head points along a slightly dropped axis from the poll to the nose)
    Cp(
      [nX - Math.cos(a) * nr * 0.9, nY - Math.sin(a) * nr * 0.9, 0],
      [nX + hx * 0.95, nY + hy * 0.95, 0],
      nr * 1.15,
      Math.min(nr * 0.85, hH * 0.42),
      2,
      'neck',
    );
    const dr = o.headDrop ?? 0.32,
      ax = (t: any) => [nX + hx + hL * t, nY + hy - hH * dr * t, 0],
      tilt = Math.atan2(hH * dr, hL);
    if (o.feline) {
      E(ax(0.3), [hL * 0.42, hH * 0.46, hW * 0.48], 2, 'head', -tilt);
      E(ax(0.72), [hL * 0.17, hH * 0.22, hW * 0.27], 2, 'head', -tilt, hH * 0.06);
    } else {
      E(ax(0.2), [hL * 0.3, hH * 0.48, hW * 0.48], 2, 'head', -tilt);
      E(ax(0.62), [hL * 0.34, hH * 0.34, hW * 0.36], 2, 'head', -tilt);
      E(ax(0.9), [hL * 0.14, hH * 0.29, hW * 0.32], 2, o.snout ? 'head' : 'nose', -tilt);
    }
    if (o.snout) Cp(ax(0.85), ax(1.08), hH * 0.27, hH * 0.29, 2, 'snout', hH * 0.05);
    if (o.topknot)
      E([nX + hx + hL * 0.1, nY + hy + hH * 0.42, 0], [hL * 0.24, hH * 0.26, hW * 0.42], 2, 'head');
    // legs: forearm or thigh flaring out of the body, a slim cannon, the fetlock and hoof; hind legs bend at the stifle and hock
    const fl = o.wool ? 0.75 : 1;
    legPos.forEach(([x, z], li) => {
      const hind = li >= 2,
        h = hips.length ? 4 + li * 2 : 0,
        kn = 5 + li * 2,
        y0 = legLen;
      if (!hind) {
        Cp([x, y0 + lr * 1.3, z], [x, y0 * 0.5, z], lr * 2.3 * fl, lr * 1.15, h, 'leg', lr * 1.4);
        Cp(
          [x, y0 * 0.5, z],
          [x + lr * 0.15, y0 * 0.12, z],
          lr * 0.95,
          lr * 0.82,
          kn,
          'leg',
          lr * 0.6,
        );
      } else {
        Cp(
          [x, y0 + lr * 1.3, z],
          [x + lr * 0.9, y0 * 0.66, z],
          lr * 2.6 * fl,
          lr * 1.6,
          h,
          'leg',
          lr * 1.4,
        );
        Cp(
          [x + lr * 0.9, y0 * 0.66, z],
          [x - y0 * 0.11, y0 * 0.45, z],
          lr * 1.4,
          lr * 1.0,
          h,
          'leg',
          lr * 0.8,
        );
        Cp(
          [x - y0 * 0.11, y0 * 0.45, z],
          [x - y0 * 0.08, y0 * 0.12, z],
          lr * 0.9,
          lr * 0.8,
          kn,
          'leg',
          lr * 0.6,
        );
      }
      const fx = hind ? x - y0 * 0.08 : x + lr * 0.15;
      E([fx, y0 * 0.12, z], [lr * 1.0, lr * 1.05, lr * 0.95], kn, 'leg');
      Cp(
        [fx, y0 * 0.11, z],
        [fx + lr * 0.35, lr * 0.55, z],
        lr * 0.82,
        lr * 1.05,
        kn,
        'hoof',
        lr * 0.4,
      );
    });
    if (o.udder) E([-L * 0.2, lh + Hh * 0.12, 0], [W * 0.28, Hh * 0.16, W * 0.3], 1, 'udder');
    E([tX + L * 0.025, tY - Hh * 0.04, 0], [L * 0.05, Hh * 0.08, W * 0.1], 1, 'body');
    const hctx = { hx, hy, yb, L, len: lh },
      lctx = { len: legLen, yb: 0, hx: 0, hy: 0 };
    const paint = (P: any, x: number, y: number, z: any) => {
      switch (P.part) {
        case 'body':
          return coat(o, 'body', x, y, z, { yb, L, len: lh });
        case 'neck':
          return coat(o, 'neck', x - nX, y - nY, z, hctx);
        case 'head':
          return o.headC && !o.coat ? o.headC : coat(o, 'head', x - nX, y - nY, z, hctx);
        case 'nose':
          return o.noseC || '#3a2e2a';
        case 'snout':
          return o.snoutC || '#e0a0a0';
        case 'hoof':
          return o.hoofC || '#2a2420';
        case 'udder':
          return '#e8b0b0';
        default:
          return o.coat ? coat(o, 'leg', x, y - legLen, z, lctx) : o.legC || o.c;
      }
    };
    const bump = o.wool
      ? (x: number, y: number, z: number, P: any) =>
          P.part === 'body' ||
          (P.part === 'neck' && !o.topknot) ||
          (P.part === 'leg' && y > legLen * 0.55)
            ? Hh *
              (0.05 * Math.max(0, snoise((x / Hh) * 9, (y / Hh) * 9, (z / Hh) * 9)) +
                0.025 * Math.abs(Math.sin((x / Hh) * 45 + (y / Hh) * 13) * Math.cos((z / Hh) * 41)))
            : 0
      : null;
    const sc = sculptMesh(prims, {
      k: Hh * 0.09,
      cell: Hh * 0.05,
      blend: Hh * 0.05,
      nBones: 12,
      paint,
      bump,
    });
    // small rigid extras on the head and tail bones: eyes, ears, horns, beard, mane, tail
    const X: any[] = [];
    const head = (geo: any, c: string, m: any) =>
      X.push({
        geo,
        color: c,
        m: new THREE.Matrix4().makeTranslation(nX, nY, 0).multiply(m),
        w: () => [[2, 1]],
      });
    const tl = (geo: any, c: any, m: any) =>
      X.push({
        geo,
        color: c,
        m: new THREE.Matrix4().makeTranslation(tX, tY, 0).multiply(m),
        w: () => [[3, 1]],
      });
    if (o.feline) {
      head(
        unit.sph(),
        o.noseC,
        M(hx + hL * 0.9, hy - hH * 0.2, 0, 0, 0, 0, hH * 0.045, hH * 0.04, hH * 0.055),
      );
      [1, -1].forEach(sg => {
        const ec = coat(o, 'head', hx, hy + hH, 0.3, hctx);
        head(
          unit.cone(),
          o.coat === 'tuxedo' ? '#1c1a1a' : ec,
          M(
            hx + hL * 0.2,
            hy + hH * 0.28,
            sg * hW * 0.29,
            sg * 0.28,
            0,
            0.05,
            hW * 0.17,
            hH * 0.42,
            hW * 0.16,
          ),
        );
        head(
          unit.cone(),
          '#d8a09a',
          M(
            hx + hL * 0.27,
            hy + hH * 0.3,
            sg * hW * 0.3,
            sg * 0.28,
            0,
            0.0,
            hW * 0.08,
            hH * 0.28,
            hW * 0.09,
          ),
        );
        head(
          unit.sph(),
          '#b8c060',
          M(
            hx + hL * 0.6,
            hy + hH * 0.06,
            sg * hW * 0.25,
            0,
            0,
            0,
            hH * 0.075,
            hH * 0.1,
            hH * 0.085,
          ),
        );
        head(
          unit.sph(),
          '#0c0a08',
          M(
            hx + hL * 0.645,
            hy + hH * 0.06,
            sg * hW * 0.26,
            0,
            0,
            0,
            hH * 0.04,
            hH * 0.085,
            hH * 0.035,
          ),
        );
      });
    } else
      [1, -1].forEach(sg => {
        head(
          unit.sph(),
          '#14100e',
          M(hx + hL * 0.3, hy + hH * 0.1, sg * hW * 0.44, 0, 0, 0, hH * 0.075),
        );
        const e = o.ears || [hL * 0.35, hL * 0.15];
        head(
          leaf(e[0], e[1], 0.1, 0, 6, 0),
          o.earC || (o.coat ? coat(o, 'head', hx, hy + hH, 0, hctx) : o.c),
          M(
            hx + hL * 0.1,
            hy + hH * (o.earsOut ? 0.22 : 0.34),
            sg * hW * 0.5,
            sg * (o.earsOut ? 1.45 : o.earDroop ? 1.6 : 0.9),
            0,
            0.3,
            1,
            1,
            1,
          ),
        );
        if (o.horns === 'short')
          head(
            unit.cone(),
            o.hornC || '#d8cfae',
            M(
              hx + hL * 0.12,
              hy + hH * 0.42,
              sg * hW * 0.28,
              sg * 0.9,
              0,
              0.4,
              0.03,
              hH * 0.5,
              0.03,
            ),
          );
        if (o.horns === 'back')
          head(
            unit.cone(),
            o.hornC || '#8a7a5a',
            M(
              hx + hL * 0.08,
              hy + hH * 0.42,
              sg * hW * 0.25,
              sg * 0.5,
              0,
              1.6,
              0.025,
              hH * 0.6,
              0.025,
            ),
          );
        if (o.horns === 'curl')
          head(
            new THREE.TorusGeometry(hH * 0.35, 0.035, 6, 14, 4.5),
            o.hornC || '#c9b38a',
            M(hx + hL * 0.05, hy + hH * 0.2, sg * hW * 0.55, 0, (sg * Math.PI) / 2, 0, 1, 1, 1),
          );
        if (o.horns === 'wide')
          head(
            unit.cone(),
            o.hornC || '#d8cfae',
            M(
              hx + hL * 0.12,
              hy + hH * 0.32,
              sg * hW * 0.45,
              sg * 1.3,
              0,
              0.2,
              0.035,
              hH * 0.7,
              0.035,
            ),
          );
      });
    if (o.beard)
      for (let i = 0; i < 5; i++)
        head(
          unit.cone(),
          '#4a3626',
          M(
            hx + hL * (0.62 + i * 0.02),
            hy - hH * 0.42,
            (i - 2) * 0.008,
            Math.PI + R(-0.15, 0.15),
            0,
            R(-0.2, 0.2),
            0.012,
            0.1 + (i % 2) * 0.03,
            0.012,
          ),
        );
    if (o.mane)
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        head(
          unit.sph(),
          o.maneC || '#3a2a1a',
          M(
            hx * t - Math.sin(a) * nr * 0.85,
            hy * t + Math.cos(a) * nr * 0.85,
            0,
            0,
            0,
            a - Math.PI / 2,
            nl * 0.09,
            nr * 0.35,
            nr * 0.18,
          ),
        );
      }
    tailGeos(o.tail || { len: 0.3 }, o.c).forEach(gt => tl(gt, null, M()));
    geo = GEO[key] = joinSkinned(sc, mergeSkinned(X));
  }
  const mat = rimMat(vmat({ roughness: 0.85, skinning: true }), o.wool ? 0.3 : 0.16);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(root);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const g = new THREE.Group();
  g.add(mesh);
  g.add(contactShadow(L * 1.15, W * 2.1));
  g.userData = {
    head: neck,
    tail,
    legs: hips,
    knees,
    body,
    neckAng: a,
    kind: 'quad',
    bodyY: yb,
    legLen,
    ruminant: !!o.ruminant,
    wool: !!o.wool,
  };
  g.scale.setScalar(KA * (o.scale || 1));
  return g;
}
// merge parts into one skinned geometry; w(x,y,z) gives [[boneIndex,weight],...] for each vertex in model space
function mergeSkinned(parts: any) {
  const pos: any[] = [],
    nor: any[] = [],
    uv: any[] = [],
    cl: any[] = [],
    si: any[] = [],
    sw: any[] = [];
  const v = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  parts.forEach(({ geo, m, color, w, nb }: any) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv,
      vc = color == null ? g.attributes.color : null;
    const c = color == null ? null : color.isColor ? color : col(color);
    nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      const ws = w(v.x, v.y, v.z)
        .filter((e: any) => e[1] > 0.001)
        .sort((a2: any, b2: any) => b2[1] - a2[1])
        .slice(0, 4);
      const tot = ws.reduce((s2: any, e: any) => s2 + e[1], 0) || 1;
      for (let k = 0; k < 4; k++) {
        si.push(ws[k] ? ws[k][0] : 0);
        sw.push(ws[k] ? ws[k][1] / tot : 0);
      }
      const px = pos[pos.length - 3],
        py = pos[pos.length - 2],
        pz = pos[pos.length - 1];
      if (n) {
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        if (nb) {
          const [tn, t] = nb(px, py, pz);
          if (t > 0) v.lerp(tn, t).normalize();
        }
        nor.push(v.x, v.y, v.z);
      } else nor.push(0, 1, 0);
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      if (vc) cl.push(vc.getX(i), vc.getY(i), vc.getZ(i));
      else cl.push(c.r, c.g, c.b);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return out;
}
