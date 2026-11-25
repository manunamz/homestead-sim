import * as THREE from 'three';

import { buildGardenPlant } from './crops';
import { LEAF_SHAPE, foliageMat } from './foliage';
import { merge, unit, vmat } from './geometry';
import { grassBlades, makeGround, makeHorizon, makeTree, paintSky, snowPoints } from './landscape';
import { M, R, col, plantMeshes, speciesMat, stage } from './stage';
import { makePoints } from './tank';
import { canvasTex } from './texture';
import { GP } from '../sim/lookup';
import { state } from '../ui/state';

export function buildBed() {
  const A = state.cond.garden.area;
  const wM = Math.sqrt(A * 2),
    dM = wM / 2;
  const k = 10 / Math.max(wM, 2);
  stage.bedDims = { w: wM * k, d: dM * k, k };
  const { w, d } = stage.bedDims;
  const maxH =
    Math.max(
      0.6,
      ...Object.keys(state.stock.garden)
        .filter(id => GP[id] && (state.stock.garden as any)[id] > 0)
        .map(id => GP[id].h),
    ) * k;
  stage.dist = Math.max(w * 0.9, maxH * 1.6) + 4;
  stage.target.set(0, Math.min(2, maxH * 0.3) + 0.4, 0);
  const skyG = new THREE.SphereGeometry(90, 24, 12);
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
  const ground = makeGround(170, Math.max(w, d) * 0.9 + 6, 46);
  ground.position.y = -0.02;
  stage.root.add(ground);
  stage.outdoorGround = ground;
  stage.root.add(makeHorizon(68));
  [
    [-1, -1, 4.5, 0],
    [1, -1.2, 5.5, 1],
    [-1.25, 0.6, 3.6, 2],
  ].forEach(([sx, sz, h, ti]) => {
    const tr = makeTree(h * Math.max(1, w / 10), ti);
    tr.position.set(sx * (w / 2 + R(5, 8)), 0, sz * (d / 2 + R(4, 7)));
    tr.rotation.y = stage.rng() * 6.28;
    stage.root.add(tr);
  });
  stage.root.add(
    (stage.looseGrass = grassBlades(
      2600,
      Math.max(w, d) * 0.45,
      Math.max(w, d) * 1.4 + 4,
      (x: any, z: number) => Math.abs(x) < w / 2 + 0.5 && Math.abs(z) < d / 2 + 0.5,
    )),
  );
  const woodT = canvasTex(
    256,
    64,
    (x: any, W: number, H: number) => {
      x.fillStyle = '#8a6a48';
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) {
        x.strokeStyle = ['#6f5236', '#9c7a55', '#7a5a3c'][i % 3];
        x.globalAlpha = 0.5;
        x.lineWidth = 1 + stage.rng() * 2;
        x.beginPath();
        x.moveTo(0, stage.rng() * H);
        x.bezierCurveTo(W * 0.3, stage.rng() * H, W * 0.6, stage.rng() * H, W, stage.rng() * H);
        x.stroke();
      }
      x.globalAlpha = 1;
    },
    [2, 1],
  );
  const bedT = state.cond.garden.bed || 'ground';
  const wm =
    bedT === 'container'
      ? new THREE.MeshStandardMaterial({ color: col('#b8643a'), roughness: 0.9 })
      : new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.85 });
  const t = bedT === 'ground' ? 0.06 : 0.22,
    hB = bedT === 'ground' ? 0.14 : bedT === 'container' ? 0.55 : 0.7;
  [
    [w + 2 * t, t, 0, d / 2 + t / 2, 0],
    [w + 2 * t, t, 0, -d / 2 - t / 2, 0],
    [t, d, w / 2 + t / 2, 0, 1],
    [t, d, -w / 2 - t / 2, 0, 1],
  ].forEach(([sw, sd, x, z]) => {
    for (let b = 0; b < 2; b++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sw, hB / 2 - 0.02, sd), wm);
      m.position.set(x, (b * hB) / 2 + hB / 4, z);
      m.castShadow = m.receiveShadow = true;
      stage.root.add(m);
    }
  });
  [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ].forEach(([sx, sz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(t * 1.4, hB + 0.12, t * 1.4), wm);
    p.position.set(sx * (w / 2 + t / 2), (hB + 0.12) / 2, sz * (d / 2 + t / 2));
    p.castShadow = true;
    stage.root.add(p);
  });
  const sg = new THREE.PlaneGeometry(w, d, 40, 20);
  sg.rotateX(-Math.PI / 2);
  const sp = sg.attributes.position;
  const sc = [];
  const mulch = state.cond.garden.mulch;
  const palette = (
    mulch
      ? ['#a8824d', '#b9955e', '#8f6a3e', '#c49a62']
      : ['#3e2b1c', '#4a3423', '#33241a', '#55402c']
  ).map(col);
  for (let i = 0; i < sp.count; i++) {
    sp.setY(
      i,
      sp.getY(i) +
        stage.rng() * 0.07 +
        0.03 * Math.sin(sp.getX(i) * 3.1) * Math.cos(sp.getZ(i) * 2.7),
    );
    const c = palette[Math.floor(stage.rng() * 4)];
    sc.push(c.r, c.g, c.b);
  }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  sg.computeVertexNormals();
  stage.soil = new THREE.Mesh(sg, vmat({ roughness: 1, side: THREE.FrontSide }));
  stage.soil.position.y = hB - 0.08;
  stage.soil.receiveShadow = true;
  stage.root.add(stage.soil);
  {
    const cl = [];
    for (let i = 0; i < Math.round(w * d * 6); i++)
      cl.push({
        geo: unit.lowsph(),
        color: mulch ? ['#9a7646', '#b48c58'][i % 2] : ['#3a281b', '#4d3726', '#2e2016'][i % 3],
        m: M(
          R(-w / 2 + 0.1, w / 2 - 0.1),
          hB - 0.05,
          R(-d / 2 + 0.1, d / 2 - 0.1),
          stage.rng() * 3,
          stage.rng() * 3,
          0,
          mulch ? R(0.08, 0.16) : R(0.03, 0.07),
          mulch ? 0.012 : R(0.02, 0.04),
          mulch ? R(0.02, 0.04) : R(0.03, 0.06),
        ),
      });
    const cm = new THREE.Mesh(merge(cl), vmat({ roughness: 1, side: THREE.FrontSide }));
    cm.receiveShadow = true;
    stage.root.add(cm);
  }
  {
    const cv = state.cond.garden.cover || 'none';
    if (cv === 'mesh' || cv === 'both') {
      const hoopH = Math.min(1.6, maxH * 0.9 + 0.4);
      const mg = new THREE.CylinderGeometry(
        d / 2 + 0.1,
        d / 2 + 0.1,
        w + 0.2,
        24,
        1,
        true,
        0,
        Math.PI,
      );
      mg.rotateZ(Math.PI / 2);
      mg.scale(1, hoopH / (d / 2 + 0.1), 1);
      const mesh = new THREE.Mesh(
        mg,
        new THREE.MeshStandardMaterial({
          color: 0xf4f6f2,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          roughness: 1,
          depthWrite: false,
        }),
      );
      mesh.position.y = hB;
      stage.root.add(mesh);
    }
    if (cv === 'fence' || cv === 'both') {
      const deer = (state.cond.garden.wildlife || 'low') === 'deer';
      const fh = deer ? 2.2 : 1.1,
        m = 0.9,
        fx = w / 2 + m,
        fz = d / 2 + m;
      const pm = new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.9 });
      const wire = new THREE.MeshStandardMaterial({
        color: 0x8a8f88,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      [
        [0, fz, 2 * fx, 0],
        [0, -fz, 2 * fx, 0],
        [fx, 0, 2 * fz, Math.PI / 2],
        [-fx, 0, 2 * fz, Math.PI / 2],
      ].forEach(([x, z, len, ry]) => {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, fh), wire);
        pane.position.set(x, fh / 2, z);
        pane.rotation.y = ry;
        stage.root.add(pane);
        const nP = Math.max(2, Math.round(len / 1.6));
        for (let i = 0; i <= nP; i++) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, fh + 0.1, 0.08), pm);
          const tt = -len / 2 + (i * len) / nP;
          post.position.set(x + (ry ? 0 : tt), (fh + 0.1) / 2, z + (ry ? tt : 0));
          post.castShadow = true;
          stage.root.add(post);
        }
      });
    }
  }
  const sb = new THREE.Mesh(
    new THREE.BoxGeometry(w, hB - 0.1, d),
    new THREE.MeshStandardMaterial({ color: col('#5a3d24') }),
  );
  sb.position.y = (hB - 0.1) / 2;
  stage.root.add(sb);
  // plants laid out in rows
  const entries = Object.entries(state.stock.garden).filter(([id, n]) => GP[id] && (n as any) > 0);
  const hasSupport = entries.some(([id]) => GP[id].tags.includes('support'));
  const cap = (id: string) =>
    Math.min((state.stock.garden as any)[id], GP[id].area >= 0.8 ? 6 : GP[id].area >= 0.3 ? 10 : 18);
  const total = entries.reduce((s, [id]) => s + cap(id), 0);
  let placed = 0;
  const cols = Math.max(1, Math.ceil(Math.sqrt(total * (w / d)))),
    rows = Math.max(1, Math.ceil(total / cols));
  entries
    .sort((a, b) => GP[b[0]].h - GP[a[0]].h)
    .forEach(([id, n]) => {
      const sp = GP[id];
      const mat = (speciesMat['g:' + id] = foliageMat(sp.h, {
        amp: 0.02 + sp.h * 0.025,
        freq: 1.2 + 0.6 / (sp.h + 0.3),
        roughness: 0.75,
        shape: LEAF_SHAPE[id] || 'ovate',
      }));
      const fm = vmat({ roughness: 0.5 }),
        flm = vmat({ roughness: 0.6 });
      for (let i = 0; i < cap(id); i++) {
        const r = Math.floor(placed / cols),
          c = placed % cols;
        placed++;
        const x = -w / 2 + (c + 0.5) * (w / cols) + R(-0.15, 0.15),
          z = -d / 2 + (r + 0.5) * (d / rows) + R(-0.15, 0.15);
        const built = buildGardenPlant(id, i % 3, { hasSupport, bolted: false });
        const g = new THREE.Group();
        const fo = new THREE.Mesh(built.foliage, mat);
        fo.castShadow = true;
        g.add(fo);
        if (built.fruit) {
          const fr = new THREE.Mesh(built.fruit, fm);
          fr.castShadow = true;
          fr.visible = false;
          g.add(fr);
          g.userData.fruit = fr;
        }
        if (built.flower) {
          const fl = new THREE.Mesh(built.flower, flm);
          fl.visible = false;
          g.add(fl);
          g.userData.flower = fl;
        }
        g.position.set(x, hB - 0.06, z);
        g.rotation.y = stage.rng() * 6.28;
        g.userData.id = id;
        g.userData.i = i;
        g.userData.k = k * R(0.9, 1.1);
        g.scale.setScalar(k * 0.1);
        stage.root.add(g);
        plantMeshes.push(g);
      }
    });
  // weather & fauna
  for (let i = 0; i < 5; i++) {
    const parts = [];
    for (let j = 0; j < 6; j++)
      parts.push({
        geo: unit.sph(),
        m: M(R(-2.5, 2.5), R(-0.3, 0.6), R(-1, 1), 0, 0, 0, R(1.2, 2.4), R(0.8, 1.4), R(1, 1.8)),
        color: '#ffffff',
      });
    const cl = new THREE.Mesh(
      merge(parts),
      vmat({ transparent: true, opacity: 0.85, roughness: 1, fog: false }),
    );
    cl.position.set(R(-40, 40), R(22, 32), R(-40, 10));
    cl.userData.speed = R(0.004, 0.01);
    stage.root.add(cl);
    stage.clouds.push(cl);
  }
  const rg = new THREE.BufferGeometry();
  const rp = new Float32Array(300 * 6);
  for (let i = 0; i < 300; i++) {
    const x = R(-w, w) * 1.5,
      y = R(0, 12),
      z = R(-d, d) * 1.5;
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
  for (let i = 0; i < 14; i++) {
    const parts = [
      { geo: unit.sph(), m: M(0, 0, 0, 0, 0, 0, 0.09, 0.07, 0.07), color: '#f2c53d' },
      { geo: unit.sph(), m: M(-0.03, 0, 0, 0, 0, 0, 0.05, 0.072, 0.072), color: '#222222' },
      { geo: unit.sph(), m: M(0.08, 0, 0, 0, 0, 0, 0.045), color: '#222222' },
    ];
    const b = new THREE.Mesh(merge(parts), vmat());
    const wing = new THREE.Mesh(
      unit.disc(),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      }),
    );
    wing.scale.set(0.08, 1, 0.05);
    wing.position.y = 0.06;
    b.add(wing);
    b.scale.setScalar(0.42);
    b.userData = {
      ang: stage.rng() * 6.28,
      r: R(0.3, 0.9),
      cx: R(-w / 2, w / 2),
      cz: R(-d / 2, d / 2),
      h: R(0.9, 1.8),
    };
    b.visible = false;
    stage.root.add(b);
    stage.bees.push(b);
  }
  stage.particles.aphids = makePoints(150, 0x9bd04c, 0.05);
  stage.particles.aphids.visible = false;
  stage.particles.aphids.position.y = hB;
  stage.particles.aphids.scale.set(w, 0.6, d);
  stage.root.add(stage.particles.aphids);
  stage.sun.position.set(14, 20, 8);
}
