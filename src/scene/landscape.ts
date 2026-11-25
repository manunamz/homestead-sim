import * as THREE from 'three';

import { leaf, merge, unit, vmat } from './geometry';
import { M, R, V3, col, stage, trees } from './stage';
import { blobGeo, canvasTex, grassTexture, lowNoise } from './texture';
import { isDark } from './theme';
import { clamp } from '../sim/util';
import { state } from '../ui/state';

// a big ground sheet: flat in the working area, rising into gentle hills beyond it, with patchy colour so it never reads as one flat green
export function makeGround(size: any, flatR: number, repeat: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> {
  const seg: number = 110;
  const g: THREE.PlaneGeometry = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute = g.attributes.position,
    c: any[] = [];
  const lush: THREE.Color = col('#ffffff'),
    dryC: THREE.Color = col('#e6d9a0'),
    deep: THREE.Color = col('#b9cba8');
  for (let i: number = 0; i < p.count; i++) {
    const x: number = p.getX(i),
      z: number = p.getZ(i),
      r: number = Math.hypot(x, z),
      hn: number = lowNoise(x, z);
    if (r > flatR)
      p.setY(
        i,
        Math.pow((r - flatR) / (size / 2 - flatR), 1.7) * 9 * (0.55 + 0.45 * (hn * 0.5 + 0.5)),
      );
    const cc: THREE.Color = lush.clone()
                                .lerp(dryC, clamp(hn * 0.35 - 0.05, 0, 0.45))
                                .lerp(deep, clamp(-hn * 0.3, 0, 0.35));
    const k: number = 0.88 + 0.12 * Math.sin(x * 1.7 + z * 0.9) * Math.cos(z * 1.3);
    c.push(cc.r * k, cc.g * k, cc.b * k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const m: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({
      map: grassTexture(repeat),
      vertexColors: true,
      roughness: 1,
      color: col('#5a8a3a'),
    }),
  );
  m.receiveShadow = true;
  return m;
}
// a broadleaf tree: tapered trunk, a few limbs and a crown of lumpy foliage clusters, darker underneath
export function makeTree(h: number, tint: number = 0): THREE.Group {
  const parts: any[] = [];
  const push = (geo: any, c: string, m: any): number => parts.push({ geo, color: c, m });
  const bark: string = ['#4a3626', '#55402c', '#3f2f22'][tint % 3];
  const greens: string[] = [
    ['#2f5a26', '#3d6e2f', '#4a7d36', '#567f3a'],
    ['#33602a', '#42732f', '#5a8a3c', '#3a6a2c'],
    ['#2a5226', '#386630', '#47783a', '#2f5a2a'],
  ][tint % 3];
  push(unit.cone(), bark, M(0, 0, 0, 0, 0, 0, (0.13 * h) / 4, h * 0.6, (0.13 * h) / 4));
  for (let i: number = 0; i < 4; i++) {
    const a: number = i * 1.7 + R(-0.3, 0.3);
    push(
      unit.cone(),
      bark,
      M(
        0,
        h * 0.38 + i * 0.06 * h,
        0,
        R(0.55, 0.95),
        a,
        0,
        (0.045 * h) / 4,
        h * 0.34,
        (0.045 * h) / 4,
      ),
    );
  }
  const fol: any[] = [];
  for (let i: number = 0; i < 11; i++) {
    const a: number = stage.rng() * 6.28,
      rr: number = R(0.15, 0.95) * h * 0.3,
      y: number = h * (0.62 + R(-0.12, 0.22));
    const low: boolean = y < h * 0.66;
    fol.push({
      geo: blobGeo(i % 3),
      color: low ? '#9a9a9a' : ['#ffffff', '#e2e2e2', '#cccccc'][Math.floor(stage.rng() * 3)],
      m: M(
        Math.cos(a) * rr,
        y,
        Math.sin(a) * rr,
        stage.rng() * 3,
        stage.rng() * 3,
        0,
        h * R(0.17, 0.26),
        h * R(0.15, 0.22),
        h * R(0.17, 0.26),
      ),
    });
  }
  const g: THREE.Group = new THREE.Group();
  const trunk: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(parts), vmat({ roughness: 0.95, side: THREE.FrontSide }));
  trunk.castShadow = trunk.receiveShadow = true;
  const crown: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    merge(fol),
    vmat({ roughness: 0.95, side: THREE.FrontSide, color: col(greens[2]) }),
  );
  crown.castShadow = crown.receiveShadow = true;
  g.add(trunk, crown);
  g.userData = { crown, tint: tint % 3, green: col(greens[2]) };
  trees.push(g);
  return g;
}
// distant tree line and hills on a ring, softened by fog
export function makeHorizon(R0: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> {
  const parts: any[] = [];
  for (let i: number = 0; i < 70; i++) {
    const a: number = (i / 70) * 6.28 + R(-0.04, 0.04),
      r: number = R0 * R(0.92, 1.08),
      h: number = R(3, 6.5);
    const x: number = Math.cos(a) * r,
      z: number = Math.sin(a) * r;
    const y: number = Math.pow(clamp((r - 20) / R0, 0, 1), 1.7) * 9 * 0.8;
    for (let k: number = 0; k < 3; k++)
      parts.push({
        geo: blobGeo(k),
        color: ['#2c4a2a', '#355a30', '#3f6634'][k],
        m: M(
          x + R(-2, 2),
          y + h * R(0.7, 1.1),
          z + R(-2, 2),
          0,
          stage.rng() * 3,
          0,
          R(2.2, 3.6),
          R(2, 3.2),
          R(2.2, 3.6),
        ),
      });
  }
  const m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  stage.horizonMesh = m;
  return m;
}
// loose grass blades as one instanced mesh, scattered in a ring that avoids the working area
// dense grass for one paddock: one instanced mesh whose height and colour follow that paddock's grass mass
export function cellGrass(x0: number, x1: number, z0: number, z1: number, n: number): THREE.InstancedMesh<any, THREE.MeshStandardMaterial> {
  const g: any = leaf(0.11, 0.014, 0.35, 0.25, 4, 0);
  const im: THREE.InstancedMesh<any, THREE.MeshStandardMaterial> = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }),
    n,
  );
  const m4: THREE.Matrix4 = new THREE.Matrix4(),
    q: THREE.Quaternion = new THREE.Quaternion(),
    e: THREE.Euler = new THREE.Euler(),
    cl: THREE.Color = new THREE.Color();
  const pal: THREE.Color[] = ['#a4a4a4', '#c0c0c0', '#d8d8d8', '#ececec', '#b4b4b4', '#f6f6f6'].map(col);
  for (let k: number = 0; k < n; k++) {
    e.set(-(Math.PI / 2 - R(1.15, 1.5)), stage.rng() * 6.28, 0);
    q.setFromEuler(e);
    const sc: number = R(0.7, 1.3);
    m4.compose(V3(R(x0, x1), 0, R(z0, z1)), q, V3(sc, sc * R(0.8, 1.3), sc));
    im.setMatrixAt(k, m4);
    im.setColorAt(k, cl.copy(pal[Math.floor(stage.rng() * pal.length)]));
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.receiveShadow = true;
  return im;
}
export function grassBlades(n: number, inner: number, outer: number, avoid: any): THREE.InstancedMesh<any, THREE.MeshStandardMaterial> {
  const g: any = leaf(0.22, 0.025, 0.35, 0.2, 4, 0);
  const im: THREE.InstancedMesh<any, THREE.MeshStandardMaterial> = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }),
    n,
  );
  const m4: THREE.Matrix4 = new THREE.Matrix4(),
    q: THREE.Quaternion = new THREE.Quaternion(),
    e: THREE.Euler = new THREE.Euler(),
    cl: THREE.Color = new THREE.Color();
  const pal: THREE.Color[] = ['#a8a8a8', '#c4c4c4', '#dcdcdc', '#eeeeee', '#b8b8b8'].map(col);
  let k: number = 0;
  for (let tries: number = 0; k < n && tries < n * 6; tries++) {
    const a: number = stage.rng() * 6.28,
      r: number = Math.sqrt(R(inner * inner, outer * outer)),
      x: number = Math.cos(a) * r,
      z: number = Math.sin(a) * r;
    if (avoid && avoid(x, z)) continue;
    e.set(-(Math.PI / 2 - R(1.1, 1.5)), stage.rng() * 6.28, 0);
    q.setFromEuler(e);
    const sc: number = R(0.6, 1.4);
    m4.compose(V3(x, 0, z), q, V3(sc, sc * R(0.8, 1.4), sc));
    im.setMatrixAt(k, m4);
    im.setColorAt(k, cl.copy(pal[Math.floor(stage.rng() * pal.length)]));
    k++;
  }
  im.count = k;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.receiveShadow = true;
  return im;
}
// seasons in the view: leaves, grass colour, frost, snow and the height of the sun, all read off the run's weather
export function snowPoints(span: number): THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> {
  const n: number = 700,
    pos: Float32Array<ArrayBuffer> = new Float32Array(n * 3);
  for (let i: number = 0; i < n; i++) {
    pos[i * 3] = R(-span, span);
    pos[i * 3 + 1] = R(0, 14);
    pos[i * 3 + 2] = R(-span, span);
  }
  const g: THREE.BufferGeometry = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flake: THREE.CanvasTexture = canvasTex(32, 32, (x: any, W: number, H: number) => {
    const gr: any = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, W, H);
  });
  const p: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      map: flake,
      color: 0xffffff,
      size: 0.14,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      alphaTest: 0.02,
    }),
  );
  p.visible = false;
  return p;
}
export function paintSky(): void {
  if (!stage.sky) return;
  const dark: boolean = isDark();
  const T: any = state.result && (state.result as any).series.temp ? (state.result as any).series.temp[state.t] : 18;
  const rain: any = state.result && (state.result as any).series.rain ? (state.result as any).series.rain[state.t] : 0;
  const top: THREE.Color = col(
      dark ? '#15283a' : rain > 15 ? '#8aa0b4' : T > 28 ? '#4a8fd8' : T < 4 ? '#8fa6bc' : '#4f9be6',
    ),
    hor: THREE.Color = col(
      dark ? '#2b4455' : rain > 15 ? '#b7c3cc' : T > 28 ? '#f2d7a8' : T < 4 ? '#dde3e8' : '#cfe9f8',
    );
  const g: any = stage.sky.geometry,
    p: any = g.attributes.position,
    c: any = g.attributes.color;
  for (let i: number = 0; i < p.count; i++) {
    const t: number = clamp(p.getY(i) / 90, 0, 1);
    const cc: THREE.Color = hor.clone().lerp(top, Math.pow(t, 0.6));
    c.setXYZ(i, cc.r, cc.g, cc.b);
  }
  c.needsUpdate = true;
  if (stage.scene.fog) stage.scene.fog.color.copy(hor);
}
