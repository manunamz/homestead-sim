import * as THREE from 'three';

import { mulberry32 } from '../sim/util';
import { $ } from '../ui/dom';

export const box = $('#scene');
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fish = [],
  plantMeshes = [],
  speciesMat = {},
  trees = [];
// ---------- small helpers ----------
export const col = h => new THREE.Color(h).convertSRGBToLinear();
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
  const m = new THREE.Matrix4().makeTranslation(x, y, z);
  m.multiply(new THREE.Matrix4().makeRotationY(ry));
  m.multiply(new THREE.Matrix4().makeRotationX(rx));
  m.multiply(new THREE.Matrix4().makeRotationZ(rz));
  m.multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
  return m;
};
export const R = (a, b) => a + stage.rng() * (b - a);
export const GEO = {};
// ---------- living materials: shader time shared by every animated material ----------
export const UT = { value: 0 };

// ====================== PASTURE ======================

export const KA = 0.36;

export const stage = {
  renderer: undefined,
  scene: undefined,
  camera: undefined,
  root: undefined,
  mode: 'aquarium',
  rng: mulberry32(3),
  frame: 0,
  theta: 0.95,
  phi: 1.15,
  dist: 16,
  target: null,
  raf: null,
  hasThree: typeof THREE !== 'undefined',
  horizonMesh: null,
  outdoorGround: null,
  looseGrass: null,
  roofMats: [],
  dungMesh: null,
  glassMesh: null,
  particles: {},
  sky: null,
  clouds: [],
  bees: [],
  waterSurf: null,
  water: null,
  gravel: null,
  soil: null,
  hemi: undefined,
  amb: undefined,
  sun: undefined,
  tank: { w: 10, h: 5, d: 5 },
  bedDims: { w: 10, d: 5, k: 2 },
  hood: null,
  paddock: { w: 14, d: 8.75 },
  paddockGrid: { cols: 1, rows: 1, NP: 1 },
  pastureGround: null,
  hayBales: [],
  rats: [],
  ratSpots: [],
  ratN: 0,
  predatorFigs: [],
  shelterObjs: [],
  lastOcc: -1,
  hawk: null,
  FX: [],
  evT: -1,
  holdUntil: 0,
  post: null,
  postOn: true,
};
