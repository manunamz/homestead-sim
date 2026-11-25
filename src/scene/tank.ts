import type { AqAnimal, AqPlant } from '../sim/types';
import * as THREE from 'three';

import { buildStand } from './aquatic-plants';
import { makeFish } from './fish';
import { LEAF_SHAPE, foliageMat } from './foliage';
import { merge, unit, vmat } from './geometry';
import { M, R, V3, col, fish, plantMeshes, speciesMat, stage } from './stage';
import { canvasTex, noise } from './texture';
import { AQ_A, AQ_P } from '../sim/lookup';
import { has } from '../sim/util';
import { state } from '../ui/state';

export function buildTank(): void {
  const V: any = state.cond.aquarium.volume;
  const L: number = Math.cbrt(V) * 1.7;
  const k: number = 10 / Math.max(L, 1);
  stage.tank = { w: Math.max(L * k, 4), h: (L / 1.9) * k, d: (L / 2.2) * k };
  const { w, h, d } = stage.tank;
  stage.dist = Math.max(w * 0.95, h * 2.1) + 3;
  stage.target.set(0, h * 0.42, 0);
  const gk: THREE.BoxGeometry = new THREE.BoxGeometry(w, h, d);
  const glass: THREE.Mesh<THREE.BoxGeometry, THREE.MeshPhysicalMaterial> = new THREE.Mesh(
    gk,
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe9f2,
      transparent: true,
      opacity: 0.1,
      roughness: 0.05,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glass.position.y = h / 2;
  stage.root.add(glass);
  stage.glassMesh = glass;
  const edges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial> = new THREE.LineSegments(
    new THREE.EdgesGeometry(gk),
    new THREE.LineBasicMaterial({ color: 0x7d919a, transparent: true, opacity: 0.5 }),
  );
  edges.position.y = h / 2;
  stage.root.add(edges);
  const rimM: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({ color: col('#1d1f22'), roughness: 0.6 });
  [[0.02], [h - 0.14]].forEach(([y]) => {
    const r: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.16, d + 0.16), rimM);
    r.position.y = y + 0.07;
    stage.root.add(r);
  });
  stage.hood = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.2, 0.28, d * 0.55),
    new THREE.MeshStandardMaterial({ color: col('#2a2d31'), roughness: 0.5 }),
  );
  stage.hood.position.set(0, h + 0.22, -d * 0.1);
  stage.root.add(stage.hood);
  const strip: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial> = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.4, 0.02, d * 0.2),
    new THREE.MeshBasicMaterial({ color: 0xfff9e6 }),
  );
  strip.position.set(0, h + 0.08, -d * 0.1);
  stage.root.add(strip);
  stage.hood.userData.strip = strip;
  const standH: number = Math.max(2.2, h * 0.8);
  const cab: THREE.CanvasTexture = canvasTex(256, 256, (x: any, W: number, H: number) => {
    x.fillStyle = '#2e2924';
    x.fillRect(0, 0, W, H);
    for (let i: number = 0; i < 140; i++) {
      x.strokeStyle = `rgba(${stage.rng() < 0.5 ? '20,16,12' : '70,60,50'},${0.15 + stage.rng() * 0.2})`;
      x.lineWidth = 1;
      x.beginPath();
      const y: number = stage.rng() * H;
      x.moveTo(0, y);
      x.bezierCurveTo(
        W * 0.3,
        y + stage.rng() * 6 - 3,
        W * 0.7,
        y + stage.rng() * 6 - 3,
        W,
        y + stage.rng() * 4 - 2,
      );
      x.stroke();
    }
    x.strokeStyle = 'rgba(0,0,0,0.6)';
    x.lineWidth = 3;
    x.strokeRect(10, 14, W / 2 - 16, H - 28);
    x.strokeRect(W / 2 + 6, 14, W / 2 - 16, H - 28);
    x.fillStyle = '#8a8a86';
    x.fillRect(W / 2 - 14, H / 2 - 12, 4, 24);
    x.fillRect(W / 2 + 10, H / 2 - 12, 4, 24);
  });
  const stand: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial[]> = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, standH, d + 0.8), [
    new THREE.MeshStandardMaterial({ color: col('#2b2622'), roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: col('#2b2622'), roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: col('#2b2622'), roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: col('#2b2622') }),
    new THREE.MeshStandardMaterial({ map: cab, roughness: 0.75 }),
    new THREE.MeshStandardMaterial({ color: col('#2b2622') }),
  ]);
  stand.position.y = -standH / 2;
  stand.receiveShadow = true;
  stage.root.add(stand);
  const floorT: THREE.CanvasTexture = canvasTex(
    512,
    512,
    (x: any, W: number, H: number) => {
      for (let r: number = 0; r < 8; r++) {
        const y: number = (r * H) / 8;
        let xx: number = -stage.rng() * W * 0.5;
        while (xx < W) {
          const ln: number = W * R(0.35, 0.7);
          x.fillStyle = ['#6e5238', '#7a5c40', '#64482f', '#80634a'][Math.floor(stage.rng() * 4)];
          x.fillRect(xx, y, ln, H / 8);
          for (let i: number = 0; i < 30; i++) {
            x.fillStyle = `rgba(30,20,10,${stage.rng() * 0.15})`;
            x.fillRect(xx + stage.rng() * ln, y + (stage.rng() * H) / 8, R(10, 40), 1);
          }
          x.fillStyle = 'rgba(0,0,0,0.45)';
          x.fillRect(xx, y, 2, H / 8);
          xx += ln;
        }
        x.fillStyle = 'rgba(0,0,0,0.5)';
        x.fillRect(0, y, W, 2);
      }
    },
    [6, 6],
  );
  const floor: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.6 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -standH;
  floor.receiveShadow = true;
  stage.root.add(floor);
  const wallT: THREE.CanvasTexture = canvasTex(
    256,
    256,
    (x: any, W: any, H: any) => {
      x.fillStyle = '#4a4640';
      x.fillRect(0, 0, W, H);
      noise(x, W, H, ['#45413b', '#504c45', '#3f3b36'], 900, 6);
    },
    [8, 4],
  );
  const wall: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 40),
    new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.95 }),
  );
  wall.position.set(0, 20 - standH, -d / 2 - 2.2);
  wall.receiveShadow = true;
  stage.root.add(wall);
  const bgT: THREE.CanvasTexture = canvasTex(64, 256, (x: any, W: any, H: any) => {
    const g: any = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0f4a66');
    g.addColorStop(0.55, '#082b3d');
    g.addColorStop(1, '#03121b');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  });
  const back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.02, h - 0.02),
    new THREE.MeshBasicMaterial({ map: bgT }),
  );
  back.position.set(0, h / 2, -d / 2 - 0.02);
  stage.root.add(back);
  // gravel with speckle
  const pebT: THREE.CanvasTexture = canvasTex(
    512,
    512,
    (x: any, W: number, H: number) => {
      x.fillStyle = '#6b5a44';
      x.fillRect(0, 0, W, H);
      for (let i: number = 0; i < 5200; i++) {
        const px: number = stage.rng() * W,
          py: number = stage.rng() * H,
          r: number = R(2.5, 7);
        const base: string = ['#b8a27e', '#9a8462', '#c9b894', '#7d6a50', '#d8cdb4', '#8a8478', '#a8a094'][
          Math.floor(stage.rng() * 7)
        ];
        const g: any = x.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.1, px, py, r);
        g.addColorStop(0, '#f4ecdc');
        g.addColorStop(0.25, base);
        g.addColorStop(1, 'rgba(40,30,20,0.9)');
        x.fillStyle = g;
        x.beginPath();
        x.ellipse(px, py, r, r * R(0.6, 1), stage.rng() * 3, 0, 6.28);
        x.fill();
      }
    },
    [w / 3, d / 3],
  );
  const gg: THREE.PlaneGeometry = new THREE.PlaneGeometry(w - 0.12, d - 0.12, 48, 24);
  gg.rotateX(-Math.PI / 2);
  const gp: THREE.BufferAttribute | THREE.InterleavedBufferAttribute = gg.attributes.position;
  const gc: any[] = [];
  for (let i: number = 0; i < gp.count; i++) {
    const z: number = gp.getZ(i);
    gp.setY(i, gp.getY(i) + stage.rng() * 0.03 + (-z / d + 0.5) * 0.35);
    const k: number = 0.85 + stage.rng() * 0.25;
    gc.push(k, k, k);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  gg.computeVertexNormals();
  stage.gravel = new THREE.Mesh(gg, vmat({ map: pebT, roughness: 0.95, side: THREE.FrontSide }));
  stage.gravel.position.y = 0.3;
  stage.gravel.receiveShadow = true;
  stage.root.add(stage.gravel);
  const gb: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.12, 0.3, d - 0.12),
    new THREE.MeshStandardMaterial({ color: col('#8d7352') }),
  );
  gb.position.y = 0.15;
  stage.root.add(gb);
  // hardscape
  const stoneT: THREE.CanvasTexture = canvasTex(256, 256, (x: any, W: number, H: number) => {
    x.fillStyle = '#6a6862';
    x.fillRect(0, 0, W, H);
    noise(x, W, H, ['#57554f', '#7d7a72', '#4a4844', '#8a867c', '#6f6a5e'], 2200, 9);
    noise(x, W, H, ['#3f3d39', '#9a968c'], 500, 2);
    for (let i: number = 0; i < 14; i++) {
      x.strokeStyle = `rgba(${stage.rng() < 0.6 ? '45,44,40' : '160,156,146'},${0.12 + stage.rng() * 0.15})`;
      x.lineWidth = R(0.5, 1.5);
      x.beginPath();
      let px: number = stage.rng() * W,
        py: number = stage.rng() * H;
      x.moveTo(px, py);
      for (let k: number = 0; k < 5; k++) {
        px += R(-25, 25);
        py += R(-25, 25);
        x.lineTo(px, py);
      }
      x.stroke();
    }
  });
  const rockSpots: number[][] = [
    [-w * 0.18, -d * 0.18, 0.75],
    [-w * 0.05, -d * 0.25, 0.5],
    [w * 0.28, -d * 0.05, 0.6],
    [w * 0.36, d * 0.15, 0.35],
    [-w * 0.32, d * 0.1, 0.3],
  ];
  rockSpots.forEach(([rx, rz, sz], i) => {
    const rg: THREE.SphereGeometry = new THREE.SphereGeometry(1, 20, 14);
    const p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute = rg.attributes.position;
    const a: number = R(1, 3),
      b: number = R(1, 3);
    for (let j: number = 0; j < p.count; j++) {
      const x: number = p.getX(j),
        y: number = p.getY(j),
        z: number = p.getZ(j);
      const f: number =
        1 +
        0.18 * Math.sin(x * a * 2 + z) +
        0.12 * Math.cos(y * b * 3) +
        0.06 * Math.sin((x - z) * 7);
      p.setXYZ(j, x * f * R(0.98, 1.02), Math.max(-0.35, y) * f * 0.75, z * f);
    }
    rg.computeVertexNormals();
    const rock: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      rg,
      new THREE.MeshStandardMaterial({
        map: stoneT,
        color: col(['#d8d4cc', '#c8c2b8', '#bab6ae'][i % 3]),
        roughness: 0.9,
      }),
    );
    rock.scale.setScalar(sz * Math.max(1, w / 10));
    rock.position.set(rx, 0.3 + sz * 0.25, rz);
    rock.rotation.y = stage.rng() * 6;
    rock.castShadow = rock.receiveShadow = true;
    stage.root.add(rock);
  });
  const wood: any[] = [];
  function limb(x0: number, y0: number, z0: number, ang: number, yaw: any, r0: number, depth: number): void {
    let x: number = x0,
      y: number = y0,
      z: number = z0,
      a: number = ang,
      r: number = r0;
    for (let i: number = 0; i < 4; i++) {
      const ln: number = R(0.55, 1.0) * (depth ? 0.6 : 1);
      wood.push({
        geo: unit.cone(),
        m: M(x, y, z, 0, yaw, -Math.PI / 2 + a, r, ln, r),
        color: i % 2 ? '#4a3322' : '#55402c',
      });
      x += Math.cos(a) * Math.cos(yaw) * ln * 0.92;
      y += Math.sin(a) * ln * 0.92;
      z -= Math.cos(a) * Math.sin(yaw) * ln * 0.92;
      if (!depth && i === 1) limb(x, y, z, a + R(0.4, 0.8), yaw + R(-0.8, 0.8), r * 0.6, 1);
      a += R(-0.25, 0.45);
      r *= 0.72;
      if (r < 0.02) break;
    }
  }
  limb(-w * 0.32, 0.35, -d * 0.05, 0.35, 0.3, 0.2, 0);
  limb(-w * 0.3, 0.38, -d * 0.1, 0.75, -0.4, 0.13, 1);
  const dw: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(merge(wood), vmat({ roughness: 0.95 }));
  dw.castShadow = true;
  stage.root.add(dw);
  // equipment
  const f: any = state.cond.aquarium.filter;
  if (f === 'hob' || f === 'canister') {
    const fb: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.BoxGeometry(f === 'canister' ? 1.2 : 1.6, f === 'canister' ? 0.6 : 1.3, 0.7),
      new THREE.MeshStandardMaterial({ color: col('#23262a'), roughness: 0.6 }),
    );
    fb.position.set(w / 2 - 1.4, f === 'canister' ? h - 0.2 : h - 0.4, -d / 2 - 0.45);
    stage.root.add(fb);
    const tube: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, h * 0.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x3a4a50, transparent: true, opacity: 0.7 }),
    );
    tube.position.set(w / 2 - 1.4, h * 0.55, -d / 2 + 0.3);
    stage.root.add(tube);
    const spout: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.06, 0.5),
      new THREE.MeshStandardMaterial({ color: col('#23262a') }),
    );
    spout.position.set(w / 2 - 1.4, h * 0.9, -d / 2 + 0.25);
    stage.root.add(spout);
  }
  if (f === 'sponge') {
    const sp: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: col('#2f2f2f'), roughness: 1 }),
    );
    sp.position.set(w / 2 - 0.7, 0.75, -d / 2 + 0.6);
    stage.root.add(sp);
    const line: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, h, 6),
      new THREE.MeshStandardMaterial({ color: 0xdddddd, transparent: true, opacity: 0.6 }),
    );
    line.position.set(w / 2 - 0.7, h / 2 + 0.3, -d / 2 + 0.6);
    stage.root.add(line);
  }
  const heater: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, h * 0.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xbfd3da, transparent: true, opacity: 0.6 }),
  );
  heater.position.set(-w / 2 + 0.5, h * 0.45, -d / 2 + 0.35);
  stage.root.add(heater);
  const cap: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial> = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: col('#c0302a') }),
  );
  cap.position.set(-w / 2 + 0.5, h * 0.75 + 0.05, -d / 2 + 0.35);
  stage.root.add(cap);
  const lamp: THREE.SpotLight = new THREE.SpotLight(0xfff6e6, 1.4, h * 3, Math.PI / 3, 0.6, 1.2);
  lamp.position.set(0, h + 0.1, -d * 0.05);
  lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.001;
  stage.root.add(lamp, lamp.target);
  stage.hood.userData.lamp = lamp;
  const causT: THREE.CanvasTexture = canvasTex(
    256,
    256,
    (x: any, W: number, H: number) => {
      const img: any = x.createImageData(W, H);
      for (let j: number = 0; j < H; j++)
        for (let i: number = 0; i < W; i++) {
          const u: number = (i / W) * 6.28,
            v: number = (j / H) * 6.28;
          let s2: number = 0;
          for (let k: number = 0; k < 4; k++) {
            const a: number = k * 1.7;
            s2 += Math.sin(
              u * Math.cos(a) * 3 + v * Math.sin(a) * 3 + k * 2.3 + Math.sin(v * 2 + k) * 1.5,
            );
          }
          const c2: number = Math.pow(Math.max(0, 1 - Math.abs(s2) / 1.2), 3) * 255;
          const o: number = (j * W + i) * 4;
          img.data[o] = c2;
          img.data[o + 1] = c2;
          img.data[o + 2] = c2 * 0.95;
          img.data[o + 3] = 255;
        }
      x.putImageData(img, 0, 0);
    },
    [w / 3, d / 3],
  );
  const caus: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> = new THREE.Mesh(
    gg.clone(),
    new THREE.MeshBasicMaterial({
      map: causT,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  caus.position.y = 0.305;
  stage.root.add(caus);
  stage.particles.caustics = caus;
  const shaftT: THREE.CanvasTexture = canvasTex(32, 128, (x: any, W: any, H: any) => {
    const g: any = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,250,230,0.9)');
    g.addColorStop(1, 'rgba(255,250,230,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    const g2: any = x.createLinearGradient(0, 0, W, 0);
    g2.addColorStop(0, 'rgba(0,0,0,1)');
    g2.addColorStop(0.5, 'rgba(0,0,0,0)');
    g2.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = g2;
    x.fillRect(0, 0, W, H);
  });
  stage.particles.shafts = [];
  for (let i: number = 0; i < 6; i++) {
    const sh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> = new THREE.Mesh(
      new THREE.PlaneGeometry(R(0.4, 0.9), h * 0.85),
      new THREE.MeshBasicMaterial({
        map: shaftT,
        transparent: true,
        opacity: 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    sh.position.set(R(-w / 2 + 0.8, w / 2 - 0.8), h * 0.45, R(-d / 2 + 0.6, d / 2 - 0.6));
    sh.rotation.set(0, R(-0.6, 0.6), R(-0.15, 0.15));
    sh.userData.phase = stage.rng() * 6.28;
    stage.root.add(sh);
    stage.particles.shafts.push(sh);
  }
  // water volume + surface
  stage.water = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.1, h * 0.9, d - 0.1),
    new THREE.MeshPhysicalMaterial({
      color: col('#2f86b0'),
      transparent: true,
      opacity: 0.16,
      roughness: 0.2,
      depthWrite: false,
    }),
  );
  stage.water.position.y = (h * 0.9) / 2 + 0.02;
  stage.root.add(stage.water);
  const sg: THREE.PlaneGeometry = new THREE.PlaneGeometry(w - 0.1, d - 0.1, 28, 14);
  sg.rotateX(-Math.PI / 2);
  stage.waterSurf = new THREE.Mesh(
    sg,
    new THREE.MeshPhysicalMaterial({
      color: col('#9fdcf0'),
      transparent: true,
      opacity: 0.35,
      roughness: 0.05,
      metalness: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  stage.waterSurf.position.y = h * 0.9 + 0.02;
  stage.root.add(stage.waterSurf);
  // plants
  Object.entries(state.plants.aquarium).forEach(([id, n]) => {
    const sp: AqPlant = AQ_P[id];
    if (!sp || (n as any) <= 0) return;
    const hg: number = ((): number => {
      const g0: any = buildStand(id, 0);
      if (!g0.boundingBox) g0.computeBoundingBox();
      return Math.max(0.2, g0.boundingBox.max.y);
    })();
    const mat: THREE.MeshStandardMaterial = (speciesMat['p:' + id] = foliageMat(hg, {
      shape: LEAF_SHAPE[id] || 'ovate',
      amp: sp.floating ? 0.02 * hg : 0.07 * hg,
      freq: 0.55,
      bias: sp.floating ? 0 : 0.04 * hg,
      flutter: 2.5,
      roughness: 0.6,
    }));
    for (let i: number = 0; i < Math.min(Number(n), 12); i++) {
      const m: THREE.Mesh<any, THREE.MeshStandardMaterial> = new THREE.Mesh(buildStand(id, i % 3), mat);
      m.castShadow = true;
      m.rotation.y = stage.rng() * 6.28;
      const sc: number = 0.9 + stage.rng() * 0.3;
      m.userData.sc = sc;
      if (sp.floating && id !== 'hornwort') {
        m.position.set(R(-w / 2 + 0.7, w / 2 - 0.7), h * 0.9, R(-d / 2 + 0.5, d / 2 - 0.5));
        m.userData.floating = true;
      } else m.position.set(R(-w / 2 + 0.7, w / 2 - 0.7), 0.33, R(-d / 2 + 0.5, d / 2 - 0.5));
      m.userData.id = id;
      m.scale.setScalar(0.25 * sc);
      stage.root.add(m);
      plantMeshes.push(m);
    }
  });
  // animals
  Object.entries(state.stock.aquarium).forEach(([id, n]) => {
    const sp: AqAnimal = AQ_A[id];
    if (!sp || (n as any) <= 0) return;
    for (let i: number = 0; i < Math.min(Number(n), 24); i++) {
      const fm: THREE.Group = makeFish(sp);
      fm.userData = {
        ...fm.userData,
        id,
        sp,
        i,
        vel: V3(stage.rng() - 0.5, (stage.rng() - 0.5) * 0.2, stage.rng() - 0.5).multiplyScalar(
          0.02,
        ),
        wander: stage.rng() * 6.28,
        phase: stage.rng() * 6.28,
      };
      const bottom: boolean =
          has(sp, 'bottom') || has(sp, 'shrimp') || has(sp, 'clawed') || sp.kind === 'other',
        snail: boolean = has(sp, 'snail');
      if (snail) {
        const side: number = stage.rng() < 0.5 ? 1 : -1;
        fm.position.set(side * (w / 2 - 0.12), R(0.6, h * 0.8), R(-d / 2 + 0.6, d / 2 - 0.6));
        fm.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        fm.userData.side = side;
      } else
        fm.position.set(
          R(-w / 2 + 0.6, w / 2 - 0.6),
          bottom ? 0.45 : R(0.8, h * 0.8),
          R(-d / 2 + 0.6, d / 2 - 0.6),
        );
      stage.root.add(fm);
      fish.push(fm);
    }
  });
  stage.particles.bubbles = makePoints(50, 0xbfefff, 0.07);
  stage.particles.bubbles.position.set(
    f === 'sponge' ? w / 2 - 0.7 : w / 2 - 1.4,
    0.3,
    f === 'sponge' ? -d / 2 + 0.6 : -d / 2 + 0.35,
  );
  stage.root.add(stage.particles.bubbles);
}
export function makePoints(n: any, color: number, size: number): THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> {
  const geo: THREE.BufferGeometry = new THREE.BufferGeometry();
  const pos: Float32Array<ArrayBuffer> = new Float32Array(n * 3);
  for (let i: number = 0; i < n; i++) {
    pos[i * 3] = (stage.rng() - 0.5) * 0.4;
    pos[i * 3 + 1] = stage.rng() * 5;
    pos[i * 3 + 2] = (stage.rng() - 0.5) * 0.4;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.7 }),
  );
}
