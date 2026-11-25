import * as THREE from 'three';

import { GEO, stage } from './stage';

export function canvasTex(w: number, h: number, draw: any, repeat?: any) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}
export const noise = (x: any, w: number, h: number, colors: any, n: number, r: number) => {
  for (let i = 0; i < n; i++) {
    x.fillStyle = colors[Math.floor(stage.rng() * colors.length)];
    x.globalAlpha = 0.25 + stage.rng() * 0.5;
    x.beginPath();
    x.arc(stage.rng() * w, stage.rng() * h, r * (0.5 + stage.rng()), 0, 6.28);
    x.fill();
  }
  x.globalAlpha = 1;
};

// ---------- shared outdoor environment: ground, horizon, trees, loose grass ----------
export const lowNoise = (x: any, z: number) =>
  Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13 - 0.7) +
  0.6 * Math.sin(x * 0.27 - z * 0.21 + 2.1) +
  0.35 * Math.cos(x * 0.53 + z * 0.47);
export function grassTexture(repeat: any) {
  return canvasTex(
    512,
    512,
    (x: any, W: number, H: number) => {
      x.fillStyle = '#d0d0d0';
      x.fillRect(0, 0, W, H);
      noise(x, W, H, ['#b4b4b4', '#e2e2e2', '#c2c2c2', '#ececec', '#d8d8d8'], 2400, 4);
      for (let i = 0; i < 9000; i++) {
        const px = stage.rng() * W,
          py = stage.rng() * H,
          l = 3 + stage.rng() * 7;
        x.strokeStyle = ['#a8a8a8', '#e4e4e4', '#f4f4f4', '#bcbcbc', '#ffffff', '#8e8e8e'][
          Math.floor(stage.rng() * 6)
        ];
        x.globalAlpha = 0.3 + stage.rng() * 0.5;
        x.lineWidth = 1 + stage.rng() * 0.6;
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo(
          px + (stage.rng() - 0.5) * 3,
          py - l * 0.6,
          px + (stage.rng() - 0.5) * 4,
          py - l,
        );
        x.stroke();
      }
      x.globalAlpha = 1;
    },
    [repeat, repeat],
  );
}
export const blobGeo = (k: any) =>
  GEO['blob' + k] ||
  (GEO['blob' + k] = (() => {
    const g = new THREE.SphereGeometry(1, 18, 13);
    const p = g.attributes.position;
    const a = 1.3 + k * 0.7,
      b = 0.9 + k * 0.4;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const f =
        1 +
        0.16 * Math.sin(x * a * 3 + y * 2) +
        0.12 * Math.cos(z * b * 3 - x * 2) +
        0.08 * Math.sin((x + y + z) * 5);
      p.setXYZ(i, x * f, y * f * 0.85, z * f);
    }
    g.computeVertexNormals();
    return g;
  })());
// soft rim light: hides and fleeces catch light at their silhouette edges
export function rimMat(m: any, k: any) {
  m.onBeforeCompile = (sh: any) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rimF=pow(1.0-saturate(dot(normalize(vNormal),normalize(vViewPosition))),3.0); totalEmissiveRadiance+=rimF*${k.toFixed(2)}*diffuseColor.rgb;`,
    );
  };
  m.customProgramCacheKey = () => 'rim' + k;
  return m;
}
let shadowTex: any = null;
export function contactShadow(l: any, w: any) {
  shadowTex =
    shadowTex ||
    canvasTex(64, 64, (x: any, W: number, H: number) => {
      const g = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.55)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.25)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
    });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(l, w),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.renderOrder = 1;
  m.userData.keepMat = true;
  return m;
}
