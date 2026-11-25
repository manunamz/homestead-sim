import * as THREE from 'three';

import { buildBed } from './bed';
import { fxReset } from './effects';
import { loop, render } from './loop';
import { buildPasture } from './pasture';
import { makePost, sizePost } from './post';
import { V3, box, fish, plantMeshes, reduced, speciesMat, stage, trees } from './stage';
import { buildTank } from './tank';
import { theme } from './theme';
import { clamp, mulberry32 } from '../sim/util';
import { el } from '../ui/dom';
import { state } from '../ui/state';

// init
export function init(): void {
  if (!stage.hasThree) {
    box.append(
      el('div', {
        class: 'empty',
        style: 'padding:20px',
        text: '3D view needs three.js, which could not load.',
      }),
    );
    return;
  }
  stage.renderer = new THREE.WebGLRenderer({ antialias: true });
  stage.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  stage.renderer.outputEncoding = THREE.sRGBEncoding;
  stage.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  stage.renderer.toneMappingExposure = 0.95;
  stage.renderer.shadowMap.enabled = true;
  stage.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  box.prepend(stage.renderer.domElement);
  stage.post = makePost();
  stage.scene = new THREE.Scene();
  stage.camera = new THREE.PerspectiveCamera(38, 2, 0.1, 300);
  stage.hemi = new THREE.HemisphereLight(0xcfe2ff, 0x5a4a32, 0.55);
  stage.amb = new THREE.AmbientLight(0xffffff, 0.06);
  stage.sun = new THREE.DirectionalLight(0xfff0d8, 1.6);
  stage.sun.position.set(9, 16, 7);
  stage.sun.castShadow = true;
  stage.sun.shadow.mapSize.set(2048, 2048);
  stage.sun.shadow.normalBias = 0.02;
  stage.sun.shadow.camera.near = 1;
  stage.sun.shadow.camera.far = 60;
  stage.sun.shadow.camera.left = stage.sun.shadow.camera.bottom = -14;
  stage.sun.shadow.camera.right = stage.sun.shadow.camera.top = 14;
  stage.sun.shadow.bias = -0.0015;
  stage.scene.add(stage.hemi, stage.amb, stage.sun);
  stage.root = new THREE.Group();
  stage.scene.add(stage.root);
  stage.target = V3(0, 1.5, 0);
  new ResizeObserver(() => resize()).observe(box);
  resize();
  let drag: any = null;
  box.addEventListener('pointerdown', (e: any) => {
    if (e.target.closest('button,.hud,.scene-labels')) return;
    drag = { x: e.clientX, y: e.clientY };
    box.setPointerCapture(e.pointerId);
    box.style.cursor = 'grabbing';
  });
  box.addEventListener('pointermove', (e: any) => {
    if (!drag) return;
    stage.theta -= (e.clientX - drag.x) * 0.008;
    stage.phi = clamp(stage.phi - (e.clientY - drag.y) * 0.006, 0.2, 1.5);
    drag = { x: e.clientX, y: e.clientY };
    render();
  });
  box.addEventListener('pointerup', () => {
    drag = null;
    box.style.cursor = 'grab';
  });
  box.addEventListener(
    'wheel',
    (e: any) => {
      e.preventDefault();
      stage.dist = clamp(stage.dist + e.deltaY * 0.02, 5, 60);
      render();
    },
    { passive: false },
  );
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    theme();
    render();
  });
  new MutationObserver(() => {
    theme();
    render();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (!reduced) loop();
}
function resize(): void {
  if (!stage.renderer) return;
  const w: any = box.clientWidth,
    h: any = box.clientHeight;
  if (!w || !h) return;
  stage.renderer.setSize(w, h, false);
  sizePost();
  stage.camera.aspect = w / h;
  stage.camera.updateProjectionMatrix();
  render();
}
function clear(): void {
  fxReset();
  trees.length = 0;
  stage.horizonMesh = null;
  stage.outdoorGround = null;
  stage.looseGrass = null;
  stage.roofMats = [];
  stage.dungMesh = null;
  stage.glassMesh = null;
  while (stage.root.children.length) stage.root.remove(stage.root.children[0]);
  fish.length = 0;
  plantMeshes.length = 0;
  stage.clouds.length = 0;
  stage.bees.length = 0;
  stage.particles = {};
  stage.sky = null;
  stage.waterSurf = null;
  stage.hood = null;
  stage.hayBales = [];
  stage.predatorFigs = [];
  stage.shelterObjs = [];
  stage.pastureGround = null;
  stage.lastOcc = -1;
  stage.hawk = null;
  for (const k in speciesMat) delete speciesMat[k];
}
// The scene is built from the current settings and stock; rebuild whenever either changes, keeping the camera where the viewer left it
let builtSig: string = '',
  builtSize: string = '';
const sceneSig = (): string =>
  stage.mode +
  '|' +
  JSON.stringify((state.cond as any)[stage.mode]) +
  '|' +
  JSON.stringify((state.stock as any)[stage.mode]) +
  (stage.mode === 'aquarium' ? '|' + JSON.stringify(state.plants.aquarium) : '');
const sizeSig = (): string =>
  stage.mode +
  '|' +
  (stage.mode === 'aquarium'
    ? state.cond.aquarium.volume
    : stage.mode === 'garden'
      ? state.cond.garden.area
      : state.cond.pasture.area);
export function setMode(m: any): void {
  stage.mode = m;
  if (!stage.scene) return;
  clear();
  theme();
  build();
  builtSig = sceneSig();
  builtSize = sizeSig();
  render();
}
export function sync(): void {
  if (!stage.scene) return;
  const s: string = sceneSig();
  if (s === builtSig) return;
  const keep: any = { theta: stage.theta, phi: stage.phi, dist: stage.dist },
    sameSize: boolean = sizeSig() === builtSize;
  clear();
  theme();
  build();
  stage.theta = keep.theta;
  stage.phi = keep.phi;
  if (sameSize) stage.dist = keep.dist;
  builtSig = s;
  builtSize = sizeSig();
  render();
}
function build(): void {
  stage.rng = mulberry32(11);
  if (stage.mode === 'aquarium') buildTank();
  else if (stage.mode === 'pasture') buildPasture();
  else buildBed();
}
