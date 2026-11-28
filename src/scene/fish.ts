import * as THREE from 'three';

import { leaf, merge, shape, unit, vmat } from './geometry';
import { makeAxolotl, makeCrayfish, makeFrog, makeShrimp, makeSnail } from './invertebrates';
import { GEO, M, col, stage } from './stage';
import { canvasTex, noise } from './texture';
import { clamp, has } from '../sim/util';
import { state } from '../ui/state';

// AQUARIUM
const FISH: Record<string, any> = {
  // profile: generic | deep | eel | flat. tail: fork|fan|round|trap|double. fins:[dorsalH, analDepth]. tex recipe draws onto (ctx, helpers)
  neon: {
    h: 0.9,
    t: 0.5,
    tail: 'fork',
    fin: '#cfd8dd',
    dor: 0.22,
    an: 0.15,
    finAlpha: 0.45,
    tex: (p: any): void => {
      p.base('#c4ccc8', '#3c4a3c');
      p.lat('#22c8ff', 0.3, 0.07, 0.1, 1);
      p.lat('#ff2030', 0.17, 0.07, 0, 0.6);
    },
  },
  rasbora: {
    h: 1.05,
    t: 0.5,
    tail: 'fork',
    fin: '#f0a070',
    dor: 0.25,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#f6c39a', '#d9743f');
      p.lat('#262626', 0.25, 0.07, 0.06, 0.42);
    },
  },
  guppy: {
    h: 0.85,
    t: 0.5,
    tail: 'fan',
    fin: '#ff8a3d',
    dor: 0.3,
    an: 0.15,
    tailScale: 1.5,
    tex: (p: any): void => {
      p.base('#d4d4d4', '#8a97a3');
      p.spots('#2bc3ff', 6, 0.06, 0, 0.5);
      p.spots('#ff7a2a', 5, 0.05, 0, 0.5);
    },
  },
  platy: {
    p: 'deep',
    h: 1,
    t: 0.6,
    tail: 'fan',
    fin: '#ffb15c',
    dor: 0.3,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#ffc26b', '#ff7a1f');
    },
  },
  danio: {
    h: 0.8,
    t: 0.5,
    tail: 'fork',
    fin: '#d0d8e0',
    dor: 0.2,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#edf0f2', '#9aa6b4');
      p.stripes('#2a4e8f', 4, 0.025);
    },
  },
  betta: {
    h: 1.1,
    t: 0.6,
    tail: 'fan',
    fin: '#c93a5c',
    dor: 0.5,
    an: 0.55,
    tailScale: 1.9,
    finAlpha: 0.75,
    tex: (p: any): void => {
      p.base('#3350d8', '#15237a');
      p.spots('#c93a5c', 8, 0.08, 0, 1);
    },
  },
  tigerbarb: {
    p: 'deep',
    h: 1.1,
    t: 0.6,
    tail: 'fork',
    fin: '#e0402a',
    dor: 0.3,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#ffd56b', '#e59f33');
      p.bars('#141414', 4, 0.06, 0.1, 0.9);
    },
  },
  cory: {
    h: 0.95,
    t: 0.75,
    tail: 'fork',
    fin: '#9aa07a',
    dor: 0.35,
    an: 0.15,
    flat: true,
    tex: (p: any): void => {
      p.base('#d8c8a0', '#5d6b3c');
      p.spots('#3a3f2a', 40, 0.02, 0, 1);
    },
  },
  angel: {
    p: 'deep',
    h: 2.3,
    t: 0.45,
    tail: 'trap',
    fin: '#dfe2e4',
    dor: 0.95,
    an: 0.95,
    finAlpha: 0.8,
    tex: (p: any): void => {
      p.base('#e8ebee', '#8e969c');
      p.bars('#1a1a1a', 3, 0.028, 0.2, 0.85);
      p.bars('#3a3a3a', 1, 0.015, 0.9, 0.95);
    },
  },
  gourami: {
    p: 'deep',
    h: 1.3,
    t: 0.55,
    tail: 'round',
    fin: '#5fb6e8',
    dor: 0.4,
    an: 0.4,
    tex: (p: any): void => {
      p.base('#6fc2f0', '#2d7cc0');
      p.bars('#e0552a', 7, 0.03, 0.05, 0.95);
    },
  },
  goldfish: {
    p: 'deep',
    h: 1.15,
    t: 0.9,
    tail: 'double',
    fin: '#ffb347',
    dor: 0.35,
    an: 0.2,
    tailScale: 1.5,
    tex: (p: any): void => {
      p.base('#ffc457', '#ff7f1a');
      p.spots('#fff6e8', 3, 0.14, 0.2, 0.9);
    },
  },
  wcmm: {
    h: 0.85,
    t: 0.5,
    tail: 'fork',
    fin: '#e03a3a',
    dor: 0.25,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#d2c3a4', '#6c5c42');
      p.lat('#f4f4f4', 0.27, 0.025, 0.1, 0.95);
    },
  },
  oscar: {
    p: 'deep',
    h: 1.3,
    t: 0.7,
    tail: 'round',
    fin: '#3a3f36',
    dor: 0.45,
    an: 0.4,
    tex: (p: any): void => {
      p.base('#454a40', '#20241c');
      p.spots('#e0601c', 14, 0.07, 0, 1);
    },
  },
  mbuna: {
    h: 1.1,
    t: 0.6,
    tail: 'round',
    fin: '#4f8bff',
    dor: 0.4,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#5b96ff', '#2448c9');
      p.bars('#182a6e', 7, 0.045, 0.05, 0.95);
    },
  },
  oto: {
    h: 0.8,
    t: 0.7,
    tail: 'fork',
    fin: '#b8b09a',
    dor: 0.25,
    an: 0.12,
    flat: true,
    tex: (p: any): void => {
      p.base('#d5ccb2', '#6d6450');
      p.lat('#2f2b25', 0.25, 0.05, 0, 1);
    },
  },
  pleco: {
    h: 0.85,
    t: 1.1,
    tail: 'round',
    fin: '#4a3a2c',
    dor: 0.6,
    an: 0.2,
    flat: true,
    tex: (p: any): void => {
      p.base('#5a4836', '#2d241b');
      p.spots('#d8c69a', 70, 0.014, 0, 1);
    },
  },
  kuhli: {
    p: 'eel',
    h: 1,
    t: 1,
    tail: 'round',
    fin: '#f2b24f',
    dor: 0.12,
    an: 0.1,
    tex: (p: any): void => {
      p.base('#f4b853', '#d8952f');
      p.bars('#3a2412', 10, 0.05, 0.02, 0.98);
    },
  },
  cardinal: {
    h: 0.95,
    t: 0.5,
    tail: 'fork',
    fin: '#cfd8dd',
    dor: 0.22,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#d8dde2', '#58707c');
      p.lat('#35d2ff', 0.29, 0.04, 0.1, 1);
      p.lat('#ff2a3a', 0.2, 0.06, 0, 1);
    },
  },
  rummynose: {
    h: 0.95,
    t: 0.5,
    tail: 'fork',
    fin: '#eeeeee',
    dor: 0.22,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#dfe3e6', '#7a8a92');
      p.head('#ff2a2a', 0.82);
      p.bars('#111111', 2, 0.02, 0.02, 0.1);
    },
  },
  ember: {
    p: 'deep',
    h: 0.9,
    t: 0.5,
    tail: 'fork',
    fin: '#ff9a3a',
    dor: 0.25,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#ffa04a', '#e06a1a');
    },
  },
  blackskirt: {
    p: 'deep',
    h: 1.25,
    t: 0.5,
    tail: 'fork',
    fin: '#222222',
    dor: 0.3,
    an: 0.5,
    tex: (p: any): void => {
      p.base('#c9ccd0', '#6b6f75');
      p.bars('#222222', 2, 0.03, 0.45, 0.75);
      p.bars('#333333', 1, 0.12, 0, 0.3);
    },
  },
  serpae: {
    p: 'deep',
    h: 1.2,
    t: 0.5,
    tail: 'fork',
    fin: '#d02a1a',
    dor: 0.3,
    an: 0.35,
    tex: (p: any): void => {
      p.base('#ff6a3a', '#d04a2a');
      p.bars('#111111', 1, 0.04, 0.6, 0.7);
    },
  },
  glowlight: {
    h: 0.9,
    t: 0.5,
    tail: 'fork',
    fin: '#d8d2c8',
    dor: 0.22,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#d8d2c8', '#8a8070');
      p.lat('#ff8a2a', 0.25, 0.03, 0, 1);
    },
  },
  congo: {
    p: 'deep',
    h: 1.1,
    t: 0.5,
    tail: 'trap',
    fin: '#c8d8e8',
    dor: 0.35,
    an: 0.25,
    tailScale: 1.3,
    finAlpha: 0.7,
    tex: (p: any): void => {
      p.base('#c8d8e8', '#6a8aa8');
      p.lat('#e0b050', 0.27, 0.05, 0.1, 0.9);
    },
  },
  blackneon: {
    h: 0.9,
    t: 0.5,
    tail: 'fork',
    fin: '#cfd8dd',
    dor: 0.22,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#d0d4d8', '#444444');
      p.lat('#111111', 0.25, 0.05, 0, 1);
      p.lat('#9fe0ff', 0.31, 0.02, 0, 1);
    },
  },
  lemon: {
    p: 'deep',
    h: 1.0,
    t: 0.5,
    tail: 'fork',
    fin: '#f2d23a',
    dor: 0.3,
    an: 0.25,
    tex: (p: any): void => {
      p.base('#f0e6a0', '#c8b860');
    },
  },
  chili: {
    h: 0.85,
    t: 0.5,
    tail: 'fork',
    fin: '#ff4a3a',
    dor: 0.2,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#ff4a3a', '#b02a2a');
      p.lat('#111111', 0.25, 0.03, 0, 0.9);
    },
  },
  cpd: {
    h: 0.9,
    t: 0.5,
    tail: 'fork',
    fin: '#e04a3a',
    dor: 0.25,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#2a4a8a', '#1a2a5a');
      p.spots('#f2e0a0', 22, 0.02, 0, 1);
    },
  },
  espei: {
    h: 1.0,
    t: 0.5,
    tail: 'fork',
    fin: '#f0a070',
    dor: 0.25,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#f0a070', '#d07040');
      p.lat('#222222', 0.25, 0.06, 0.05, 0.4);
    },
  },
  cherrybarb: {
    h: 0.95,
    t: 0.5,
    tail: 'fork',
    fin: '#f06a4a',
    dor: 0.25,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#f06a4a', '#c03a2a');
      p.lat('#5a1a1a', 0.25, 0.03, 0, 1);
    },
  },
  goldbarb: {
    p: 'deep',
    h: 1.05,
    t: 0.55,
    tail: 'fork',
    fin: '#f2c84a',
    dor: 0.3,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#f2c84a', '#d8a02a');
      p.spots('#222222', 4, 0.03, 0.1, 0.9);
    },
  },
  rosybarb: {
    p: 'deep',
    h: 1.1,
    t: 0.55,
    tail: 'fork',
    fin: '#f08a6a',
    dor: 0.3,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#f08a6a', '#d04a3a');
    },
  },
  odessa: {
    h: 1.0,
    t: 0.5,
    tail: 'fork',
    fin: '#d0c8c0',
    dor: 0.3,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#d0c8c0', '#8a8078');
      p.lat('#e03a2a', 0.25, 0.05, 0.1, 0.9);
    },
  },
  denison: {
    h: 0.8,
    t: 0.5,
    tail: 'fork',
    fin: '#f2d23a',
    dor: 0.25,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#d8dcd8', '#6a7a6a');
      p.lat('#111111', 0.25, 0.04, 0, 1);
      p.lat('#e02a2a', 0.31, 0.03, 0.5, 1);
    },
  },
  pearldanio: {
    h: 0.8,
    t: 0.5,
    tail: 'fork',
    fin: '#e0d8c8',
    dor: 0.2,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#e0d8c8', '#9a8a6a');
      p.lat('#8ad0ff', 0.27, 0.02, 0, 1);
    },
  },
  giantdanio: {
    h: 0.85,
    t: 0.5,
    tail: 'fork',
    fin: '#d8e0e8',
    dor: 0.2,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#d8e0e8', '#5a7a9a');
      p.stripes('#f2d23a', 3, 0.02);
    },
  },
  rosyred: {
    h: 0.9,
    t: 0.6,
    tail: 'fork',
    fin: '#f0b080',
    dor: 0.25,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#f0b080', '#d08050');
    },
  },
  medaka: {
    h: 0.8,
    t: 0.5,
    tail: 'round',
    fin: '#f2d8a0',
    dor: 0.2,
    an: 0.25,
    tex: (p: any): void => {
      p.base('#f2d8a0', '#d8b060');
    },
  },
  molly: {
    p: 'deep',
    h: 1.1,
    t: 0.6,
    tail: 'fan',
    fin: '#222222',
    dor: 0.45,
    an: 0.25,
    tex: (p: any): void => {
      p.base('#2a2a2a', '#111111');
    },
  },
  swordtail: {
    h: 1.0,
    t: 0.55,
    tail: 'fork',
    fin: '#ff8a3a',
    dor: 0.3,
    an: 0.2,
    tailScale: 1.6,
    tex: (p: any): void => {
      p.base('#ff8a3a', '#e05a2a');
      p.lat('#8a2a1a', 0.25, 0.02, 0, 1);
    },
  },
  endler: {
    h: 0.85,
    t: 0.5,
    tail: 'fan',
    fin: '#2bc3ff',
    dor: 0.3,
    an: 0.15,
    tailScale: 0.9,
    tex: (p: any): void => {
      p.base('#ff8a3a', '#2bc3ff');
      p.spots('#111111', 4, 0.04, 0, 0.6);
      p.spots('#39d353', 4, 0.04, 0, 0.8);
    },
  },
  pearlgourami: {
    p: 'deep',
    h: 1.3,
    t: 0.5,
    tail: 'round',
    fin: '#e8d8c8',
    dor: 0.4,
    an: 0.45,
    finAlpha: 0.8,
    tex: (p: any): void => {
      p.base('#e8d8c8', '#9a8a7a');
      p.spots('#ffffff', 60, 0.012, 0, 1);
      p.lat('#222222', 0.25, 0.02, 0, 1);
    },
  },
  honeygourami: {
    p: 'deep',
    h: 1.3,
    t: 0.5,
    tail: 'round',
    fin: '#f2b040',
    dor: 0.4,
    an: 0.4,
    tex: (p: any): void => {
      p.base('#f2b040', '#e08020');
    },
  },
  bluegourami: {
    p: 'deep',
    h: 1.3,
    t: 0.55,
    tail: 'round',
    fin: '#8ac0e8',
    dor: 0.4,
    an: 0.45,
    tex: (p: any): void => {
      p.base('#8ac0e8', '#4a80b8');
      p.spots('#222222', 2, 0.04, 0.3, 0.9);
    },
  },
  paradise: {
    p: 'deep',
    h: 1.3,
    t: 0.55,
    tail: 'fan',
    fin: '#e04a2a',
    dor: 0.5,
    an: 0.5,
    tailScale: 1.5,
    finAlpha: 0.8,
    tex: (p: any): void => {
      p.base('#4a7ad8', '#2a4aa8');
      p.bars('#e04a2a', 8, 0.03, 0, 1);
    },
  },
  sparkling: {
    h: 0.9,
    t: 0.5,
    tail: 'round',
    fin: '#8ab0c8',
    dor: 0.3,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#8ab0c8', '#4a6a8a');
      p.lat('#222222', 0.25, 0.02, 0, 1);
    },
  },
  bettaf: {
    p: 'deep',
    h: 1.0,
    t: 0.55,
    tail: 'fan',
    fin: '#c93a5c',
    dor: 0.4,
    an: 0.4,
    tailScale: 1.1,
    finAlpha: 0.8,
    tex: (p: any): void => {
      p.base('#c03a5c', '#8a2a4a');
    },
  },
  ram: {
    p: 'deep',
    h: 1.3,
    t: 0.5,
    tail: 'round',
    fin: '#4a7ad8',
    dor: 0.5,
    an: 0.4,
    tex: (p: any): void => {
      p.base('#f2c040', '#4a7ad8');
      p.bars('#111111', 1, 0.05, 0.45, 0.6);
      p.spots('#2bc3ff', 22, 0.015, 0, 1);
    },
  },
  bolivianram: {
    p: 'deep',
    h: 1.3,
    t: 0.5,
    tail: 'round',
    fin: '#e0d0b0',
    dor: 0.45,
    an: 0.35,
    tex: (p: any): void => {
      p.base('#e0d0b0', '#9a8a60');
      p.bars('#222222', 1, 0.05, 0.45, 0.6);
    },
  },
  apisto: {
    h: 1.0,
    t: 0.5,
    tail: 'round',
    fin: '#f2a02a',
    dor: 0.45,
    an: 0.3,
    tailScale: 1.3,
    tex: (p: any): void => {
      p.base('#e0c860', '#8a9a4a');
      p.lat('#222222', 0.25, 0.03, 0, 1);
    },
  },
  krib: {
    h: 1.0,
    t: 0.5,
    tail: 'round',
    fin: '#e0a040',
    dor: 0.35,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#d8c0a0', '#6a5a8a');
      p.lat('#8a2a6a', 0.22, 0.05, 0.2, 0.9);
    },
  },
  discus: {
    p: 'deep',
    h: 2.4,
    t: 0.45,
    tail: 'round',
    fin: '#e08a40',
    dor: 0.5,
    an: 0.5,
    finAlpha: 0.85,
    tex: (p: any): void => {
      p.base('#e08a40', '#c05a2a');
      p.stripes('#5ad0ff', 5, 0.015);
    },
  },
  convict: {
    p: 'deep',
    h: 1.3,
    t: 0.55,
    tail: 'round',
    fin: '#9aa0a8',
    dor: 0.45,
    an: 0.4,
    tex: (p: any): void => {
      p.base('#c8ccd0', '#7a8088');
      p.bars('#111111', 6, 0.05, 0.05, 0.95);
    },
  },
  firemouth: {
    p: 'deep',
    h: 1.3,
    t: 0.55,
    tail: 'round',
    fin: '#9ab0c0',
    dor: 0.45,
    an: 0.4,
    tex: (p: any): void => {
      p.base('#9ab0c0', '#5a7080');
      p.lat('#e03a2a', 0.1, 0.08, 0.6, 1);
    },
  },
  jackdempsey: {
    p: 'deep',
    h: 1.3,
    t: 0.6,
    tail: 'round',
    fin: '#3a4a5a',
    dor: 0.45,
    an: 0.4,
    tex: (p: any): void => {
      p.base('#3a4a5a', '#1a2a3a');
      p.spots('#5ad0ff', 40, 0.015, 0, 1);
    },
  },
  severum: {
    p: 'deep',
    h: 1.6,
    t: 0.55,
    tail: 'round',
    fin: '#c8c080',
    dor: 0.5,
    an: 0.45,
    tex: (p: any): void => {
      p.base('#c8c080', '#8a8a4a');
      p.bars('#5a5a2a', 6, 0.03, 0, 1);
    },
  },
  yellowlab: {
    h: 1.1,
    t: 0.6,
    tail: 'round',
    fin: '#f2d02a',
    dor: 0.4,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#f2d02a', '#e0b010');
      p.lat('#111111', 0.48, 0.03, 0, 0.85);
    },
  },
  peacock: {
    h: 1.2,
    t: 0.55,
    tail: 'round',
    fin: '#4a8ad8',
    dor: 0.45,
    an: 0.35,
    tex: (p: any): void => {
      p.base('#4a8ad8', '#e0a040');
      p.bars('#2a4a8a', 8, 0.03, 0, 1);
    },
  },
  pandacory: {
    h: 0.95,
    t: 0.75,
    tail: 'fork',
    fin: '#d0c8b8',
    dor: 0.35,
    an: 0.15,
    flat: true,
    tex: (p: any): void => {
      p.base('#e8e0d0', '#b8b0a0');
      p.bars('#111111', 2, 0.06, 0.15, 0.85);
      p.head('#111111', 0.86);
    },
  },
  pygmycory: {
    h: 0.9,
    t: 0.7,
    tail: 'fork',
    fin: '#d8d0c0',
    dor: 0.3,
    an: 0.15,
    flat: true,
    tex: (p: any): void => {
      p.base('#d8d0c0', '#9a9080');
      p.lat('#222222', 0.25, 0.03, 0, 1);
    },
  },
  sterbai: {
    h: 0.95,
    t: 0.75,
    tail: 'fork',
    fin: '#f2a02a',
    dor: 0.35,
    an: 0.15,
    flat: true,
    tex: (p: any): void => {
      p.base('#5a4a3a', '#3a2a1a');
      p.spots('#f0e0c0', 60, 0.012, 0, 1);
    },
  },
  clownpleco: {
    h: 0.85,
    t: 1.0,
    tail: 'round',
    fin: '#3a2a1a',
    dor: 0.5,
    an: 0.2,
    flat: true,
    tex: (p: any): void => {
      p.base('#3a2a1a', '#1a1a1a');
      p.bars('#e0a040', 6, 0.03, 0, 1);
    },
  },
  commonpleco: {
    h: 0.9,
    t: 1.1,
    tail: 'round',
    fin: '#4a4a3a',
    dor: 0.65,
    an: 0.2,
    flat: true,
    tex: (p: any): void => {
      p.base('#4a4a3a', '#2a2a1a');
      p.spots('#1a1a1a', 80, 0.014, 0, 1);
    },
  },
  rubberlip: {
    h: 0.85,
    t: 1.0,
    tail: 'round',
    fin: '#6a6a5a',
    dor: 0.5,
    an: 0.2,
    flat: true,
    tex: (p: any): void => {
      p.base('#6a6a5a', '#3a3a30');
      p.spots('#2a2a2a', 40, 0.015, 0, 1);
    },
  },
  yoyo: {
    h: 0.9,
    t: 0.7,
    tail: 'fork',
    fin: '#e0d8c0',
    dor: 0.3,
    an: 0.15,
    flat: true,
    tex: (p: any): void => {
      p.base('#e0d8c0', '#b0a888');
      p.bars('#222222', 7, 0.03, 0, 1);
    },
  },
  clownloach: {
    h: 1.0,
    t: 0.7,
    tail: 'fork',
    fin: '#e03a2a',
    dor: 0.35,
    an: 0.2,
    flat: true,
    tex: (p: any): void => {
      p.base('#f2a030', '#e08020');
      p.bars('#111111', 3, 0.08, 0.1, 0.9);
    },
  },
  zebraloach: {
    h: 0.9,
    t: 0.7,
    tail: 'fork',
    fin: '#e0d8c0',
    dor: 0.3,
    an: 0.15,
    flat: true,
    tex: (p: any): void => {
      p.base('#e0d8c0', '#b0a888');
      p.bars('#4a3a2a', 12, 0.02, 0, 1);
    },
  },
  dojo: {
    p: 'eel',
    h: 1,
    t: 1,
    tail: 'round',
    fin: '#c8a060',
    dor: 0.12,
    an: 0.1,
    tex: (p: any): void => {
      p.base('#c8a060', '#8a6a40');
      p.spots('#5a4020', 60, 0.015, 0, 1);
    },
  },
  hillstream: {
    h: 0.55,
    t: 1.5,
    tail: 'round',
    fin: '#8a8a6a',
    dor: 0.2,
    an: 0.1,
    flat: true,
    tex: (p: any): void => {
      p.base('#8a8a6a', '#5a5a40');
      p.spots('#e0e0c0', 50, 0.012, 0, 1);
    },
  },
  cae: {
    h: 0.8,
    t: 0.7,
    tail: 'fork',
    fin: '#c8a860',
    dor: 0.3,
    an: 0.15,
    flat: true,
    tex: (p: any): void => {
      p.base('#c8a860', '#8a6a40');
      p.lat('#222222', 0.25, 0.03, 0, 1);
    },
  },
  sae: {
    h: 0.8,
    t: 0.5,
    tail: 'fork',
    fin: '#d8d0b8',
    dor: 0.25,
    an: 0.15,
    tex: (p: any): void => {
      p.base('#d8d0b8', '#9a9070');
      p.lat('#111111', 0.25, 0.03, 0, 1);
    },
  },
  glasscat: {
    h: 0.8,
    t: 0.45,
    tail: 'fork',
    fin: '#cfe0e8',
    dor: 0.1,
    an: 0.5,
    alpha: 0.5,
    tex: (p: any): void => {
      p.base('#cfe0e8', '#a0b8c8');
    },
  },
  pictus: {
    h: 0.85,
    t: 0.6,
    tail: 'fork',
    fin: '#8a9098',
    dor: 0.4,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#d8dce0', '#8a9098');
      p.spots('#111111', 30, 0.02, 0, 1);
    },
  },
  upsidedown: {
    h: 0.9,
    t: 0.7,
    tail: 'fork',
    fin: '#8a7a5a',
    dor: 0.35,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#8a7a5a', '#4a3a2a');
      p.spots('#2a1a0a', 40, 0.02, 0, 1);
    },
  },
  boesemani: {
    p: 'deep',
    h: 1.2,
    t: 0.5,
    tail: 'fork',
    fin: '#f2a02a',
    dor: 0.35,
    an: 0.35,
    tex: (p: any): void => {
      p.base('#4a7ad8', '#2a4aa8');
      p.lat('#f2a02a', 0.2, 0.1, 0, 0.5);
    },
  },
  dwarfrainbow: {
    p: 'deep',
    h: 1.2,
    t: 0.5,
    tail: 'fork',
    fin: '#e03a2a',
    dor: 0.35,
    an: 0.35,
    tex: (p: any): void => {
      p.base('#8ac0e8', '#4a80b8');
    },
  },
  threadfin: {
    h: 0.9,
    t: 0.45,
    tail: 'fork',
    fin: '#f2c03a',
    dor: 0.55,
    an: 0.55,
    finAlpha: 0.7,
    tex: (p: any): void => {
      p.base('#d8d0a0', '#a09a70');
    },
  },
  hatchet: {
    p: 'deep',
    h: 1.5,
    t: 0.4,
    tail: 'fork',
    fin: '#d8d0c0',
    dor: 0.15,
    an: 0.1,
    tex: (p: any): void => {
      p.base('#d8d0c0', '#8a8070');
      p.spots('#222222', 20, 0.02, 0, 1);
    },
  },
  goldenwonder: {
    h: 0.8,
    t: 0.6,
    tail: 'round',
    fin: '#e8d060',
    dor: 0.25,
    an: 0.25,
    tex: (p: any): void => {
      p.base('#e8d060', '#c0a030');
      p.spots('#ff6a2a', 20, 0.015, 0, 1);
    },
  },
  clownkilli: {
    h: 0.8,
    t: 0.55,
    tail: 'round',
    fin: '#e03a2a',
    dor: 0.2,
    an: 0.2,
    tex: (p: any): void => {
      p.base('#f2e0a0', '#5a4a2a');
      p.bars('#5a4a2a', 4, 0.05, 0, 1);
    },
  },
  peapuffer: {
    p: 'deep',
    h: 1.1,
    t: 0.95,
    tail: 'round',
    fin: '#c8c860',
    dor: 0.15,
    an: 0.15,
    tailScale: 0.7,
    tex: (p: any): void => {
      p.base('#c8c860', '#5a7a2a');
      p.spots('#222222', 12, 0.03, 0, 1);
    },
  },
  silverdollar: {
    p: 'deep',
    h: 2.2,
    t: 0.45,
    tail: 'fork',
    fin: '#e03a3a',
    dor: 0.35,
    an: 0.45,
    tex: (p: any): void => {
      p.base('#e8ecf0', '#b0b8c0');
    },
  },
  balashark: {
    h: 1.0,
    t: 0.5,
    tail: 'fork',
    fin: '#f2d23a',
    dor: 0.6,
    an: 0.3,
    tailScale: 1.3,
    tex: (p: any): void => {
      p.base('#d8dce0', '#8a9098');
    },
  },
  rainbowshark: {
    h: 0.9,
    t: 0.5,
    tail: 'fork',
    fin: '#e03a2a',
    dor: 0.45,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#2a2a2a', '#111111');
    },
  },
  redtailshark: {
    h: 0.9,
    t: 0.5,
    tail: 'fork',
    fin: '#1a1a1a',
    tailC: '#e03a2a',
    dor: 0.45,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#1a1a1a', '#0a0a0a');
    },
  },
  tinfoil: {
    p: 'deep',
    h: 1.2,
    t: 0.5,
    tail: 'fork',
    fin: '#e03a2a',
    dor: 0.4,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#e8ecf0', '#b0b8c0');
    },
  },
  flagfish: {
    p: 'deep',
    h: 1.1,
    t: 0.6,
    tail: 'round',
    fin: '#c8b870',
    dor: 0.3,
    an: 0.3,
    tex: (p: any): void => {
      p.base('#c8b870', '#8a7a40');
      p.stripes('#e03a2a', 3, 0.012);
    },
  },
  commongoldfish: {
    h: 1.0,
    t: 0.7,
    tail: 'fork',
    fin: '#ff9a30',
    dor: 0.35,
    an: 0.2,
    tailScale: 1.3,
    tex: (p: any): void => {
      p.base('#ff9a30', '#ff6a10');
    },
  },
  koi: {
    h: 1.0,
    t: 0.75,
    tail: 'fork',
    fin: '#f8f8f8',
    dor: 0.35,
    an: 0.2,
    tailScale: 1.2,
    tex: (p: any): void => {
      p.base('#f8f8f8', '#e8e8e8');
      p.spots('#ff5a20', 4, 0.14, 0, 1);
      p.spots('#111111', 2, 0.08, 0, 1);
    },
  },
};
function fishTexture(id: string): any {
  const key: string = 'FT' + id;
  if (GEO[key]) return GEO[key];
  const W: number = 256,
    H: number = 256;
  return (GEO[key] = canvasTex(W, H, (x: any) => {
    const ax = (a: any): number => a * W,
      ay = (along: number): number => (1 - along) * H;
    const p: any = {
      base: (belly: any, back: any): void => {
        const g: any = x.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, belly);
        g.addColorStop(0.5, back);
        g.addColorStop(1, belly);
        x.fillStyle = g;
        x.fillRect(0, 0, W, H);
        noise(x, W, H, [belly, back, '#ffffff'], 300, 3);
      },
      lat: (c: any, around: number, hw: number, a0: any, a1: any): void => {
        x.fillStyle = c;
        [around, 1 - around].forEach(a =>
          x.fillRect(ax(a - hw), ay(a1), ax(2 * hw), ay(a0) - ay(a1)),
        );
      },
      bars: (c: any, n: number, hw: number, a0: number, a1: number): void => {
        x.fillStyle = c;
        for (let i: number = 0; i < n; i++) {
          const a: number = a0 + ((a1 - a0) * (i + 0.5)) / n;
          x.fillRect(0, ay(a + hw), W, ay(a - hw) - ay(a + hw));
        }
      },
      stripes: (c: any, n: number, hw: number): void => {
        x.fillStyle = c;
        for (let i: number = 0; i < n; i++) {
          const a: number = 0.25 + (i - (n - 1) / 2) * 0.07;
          [a, 1 - a].forEach(aa => x.fillRect(ax(aa - hw), 0, ax(2 * hw), H));
        }
      },
      head: (c: any, from: any): void => {
        x.fillStyle = c;
        x.fillRect(0, 0, W, ay(from));
      },
      spots: (c: any, n: number, r: any, a0: number, a1: number): void => {
        x.fillStyle = c;
        for (let i: number = 0; i < n; i++) {
          const a: number = 0.12 + stage.rng() * 0.76,
            al: number = a0 + stage.rng() * (a1 - a0);
          x.beginPath();
          x.ellipse(ax(a), ay(al), ax(r), ax(r) * 0.8, 0, 0, 6.28);
          x.fill();
        }
      },
    };
    (FISH[id] || FISH.neon).tex(p);
  }));
}
const PROFILES: Record<string, any> = {
  generic: [
    [0.02, -0.5],
    [0.09, -0.42],
    [0.19, -0.28],
    [0.25, -0.08],
    [0.26, 0.08],
    [0.22, 0.27],
    [0.13, 0.41],
    [0.0, 0.5],
  ],
  deep: [
    [0.02, -0.5],
    [0.12, -0.4],
    [0.27, -0.2],
    [0.33, 0.02],
    [0.3, 0.22],
    [0.19, 0.39],
    [0.0, 0.5],
  ],
  eel: [
    [0.03, -0.5],
    [0.07, -0.3],
    [0.085, 0],
    [0.085, 0.3],
    [0.05, 0.45],
    [0, 0.5],
  ],
};
export function bodyGeo(kind: string): any {
  const key: string = 'B' + kind;
  if (GEO[key]) return GEO[key];
  const pts: THREE.Vector2[] = new THREE.SplineCurve(PROFILES[kind].map(([r, y]: any) => new THREE.Vector2(r, y)))
    .getPoints(40)
    .map(v => new THREE.Vector2(Math.max(0, v.x), v.y));
  const g: THREE.LatheGeometry = new THREE.LatheGeometry(pts, 36);
  g.rotateZ(-Math.PI / 2);
  return (GEO[key] = g);
}
const TAILS: Record<string, any> = {
  fork: [
    [0, 0.06],
    [-0.3, 0.32],
    [-0.2, 0.02],
    [-0.2, -0.02],
    [-0.3, -0.32],
    [0, -0.06],
  ],
  fan: [
    [0, 0.08],
    [-0.2, 0.35],
    [-0.42, 0.42],
    [-0.5, 0.2],
    [-0.52, 0],
    [-0.5, -0.2],
    [-0.42, -0.42],
    [-0.2, -0.35],
    [0, -0.08],
  ],
  round: [
    [0, 0.1],
    [-0.22, 0.3],
    [-0.36, 0.12],
    [-0.38, 0],
    [-0.36, -0.12],
    [-0.22, -0.3],
    [0, -0.1],
  ],
  trap: [
    [0, 0.12],
    [-0.28, 0.42],
    [-0.34, 0],
    [-0.28, -0.42],
    [0, -0.12],
  ],
  double: [
    [0, 0.08],
    [-0.3, 0.45],
    [-0.5, 0.3],
    [-0.3, 0.06],
    [-0.3, -0.06],
    [-0.5, -0.3],
    [-0.3, -0.45],
    [0, -0.08],
  ],
};
function tailGeo(kind: string): any {
  const key: string = 'T' + kind;
  return GEO[key] || (GEO[key] = shape(TAILS[kind]));
}
// body wave for swimming: lateral offset A(s)·sin(2πs − phase), head nearly still, tail swinging ~0.1 body length; plus turn curvature
function waveMat(mat: any, wave: any, sx: number, k: number): any {
  mat.onBeforeCompile = (sh: any): void => {
    sh.uniforms.uWph = wave.ph;
    sh.uniforms.uWa = wave.amp;
    sh.uniforms.uWb = wave.bend;
    sh.uniforms.uWsx = { value: sx };
    sh.uniforms.uWk = { value: k };
    sh.vertexShader =
      'uniform float uWph,uWa,uWb,uWsx,uWk;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      float ws=clamp(0.5-position.x*uWsx,0.0,1.0); float wenv=0.02-0.08*ws+0.16*ws*ws;
      transformed.z+=(uWa*wenv*sin(6.2832*ws-uWph)+uWb*ws*ws*0.3)*uWk;`,
      );
  };
  // the shape numbers are uniforms, so every fish shares one program
  mat.customProgramCacheKey = (): string => 'wave';
  return mat;
}
export function makeFish(sp: any): THREE.Group {
  const id: any = sp.id,
    d: any = FISH[id] || FISH.neon;
  const g: THREE.Group = new THREE.Group();
  const cmPerUnit: number = (10 * Math.cbrt(state.cond.aquarium.volume) * 1.7) / stage.tank.w;
  const s: number = clamp(sp.cm / cmPerUnit / 1.9, 0.26, 1.6);
  if (has(sp, 'snail')) return makeSnail(sp, s);
  if (has(sp, 'clawed') || id === 'dwarfcray') return makeCrayfish(sp, Math.max(s, 0.3));
  if (has(sp, 'shrimp')) return makeShrimp(sp, Math.max(s, 0.26));
  if (id === 'axolotl') return makeAxolotl(sp, s);
  if (id === 'adf') return makeFrog(sp, Math.max(s, 0.3));
  const wave: any = { ph: { value: 0 }, amp: { value: 0.6 }, bend: { value: 0 } };
  g.userData.wave = wave;
  const body: THREE.Mesh<any, any> = new THREE.Mesh(
    bodyGeo(d.p || 'generic'),
    ((): any => {
      const ft: any = fishTexture(id);
      return waveMat(
        new THREE.MeshStandardMaterial({
          map: ft,
          emissive: 0xffffff,
          emissiveMap: ft,
          emissiveIntensity: 0.22,
          roughness: 0.4,
          metalness: 0.2,
          transparent: !!d.alpha,
          opacity: d.alpha || 1,
        }),
        wave,
        1,
        1.9 / d.t,
      );
    })(),
  );
  body.scale.set(1.9, d.h, d.t);
  if (d.flat) body.position.y = -0.04;
  body.castShadow = true;
  g.add(body);
  const finC: THREE.Color = col(d.fin);
  const fa: any = d.finAlpha || 0.85;
  const parts: any[] = [];
  parts.push({
    geo: leaf(0.5, 0.26, 0.1, 0, 5, 0),
    m: M(-0.05, 0.17 * d.h, 0, -Math.PI / 2 + 0.3, 0, Math.PI / 2, d.dor * 2.2, 1, 1),
    color: finC,
  }); // dorsal: leaf laid along back
  parts.push({
    geo: leaf(0.45, 0.22, 0.1, 0, 5, 0),
    m: M(-0.12, -0.16 * d.h, 0, Math.PI / 2 - 0.3, 0, Math.PI / 2, d.an * 2.2, 1, 1),
    color: finC,
  }); // anal
  [1, -1].forEach(sg => {
    parts.push({
      geo: leaf(0.28, 0.14, 0.2, 0, 4, 0),
      m: M(0.2, -0.05, sg * 0.2 * d.t, (sg * Math.PI) / 2, 0, sg * 0.5, 1, 1, 1),
      color: finC,
    });
  }); // pectorals
  [1, -1].forEach(sg => {
    parts.push({
      geo: unit.sph(),
      m: M(0.33, 0.06 * d.h, sg * 0.2 * d.t, 0, 0, 0, 0.05),
      color: '#111111',
    });
    parts.push({
      geo: unit.sph(),
      m: M(0.33, 0.06 * d.h, sg * 0.195 * d.t, 0, 0, 0, 0.075),
      color: '#f0ece0',
    });
    parts.push({
      geo: unit.sph(),
      m: M(0.335, 0.06 * d.h, sg * 0.215 * d.t, 0, 0, 0, 0.04),
      color: '#111111',
    });
  });
  if (d.p === 'deep' && d.dor > 0.5) {
    const hh: number = d.h * 0.33;
    parts.push({
      geo: shape([
        [0.08, 0],
        [-0.3, hh * 1.25],
        [-0.42, hh * 1.3],
        [-0.36, 0],
      ]),
      m: M(0, hh * 0.82, 0),
      color: finC,
    });
    parts.push({
      geo: shape([
        [0.04, 0],
        [-0.34, -hh * 1.25],
        [-0.46, -hh * 1.3],
        [-0.38, 0],
      ]),
      m: M(0, -hh * 0.82, 0),
      color: finC,
    });
    [1, -1].forEach(sg =>
      parts.push({
        geo: unit.cyl(),
        m: M(0.12, -hh * 0.7, sg * 0.04, 0, 0, Math.PI - 0.35, 0.006, hh * 1.6, 0.006),
        color: finC,
      }),
    );
  }
  const fins: THREE.Mesh<THREE.BufferGeometry, any> = new THREE.Mesh(
    merge(parts),
    waveMat(
      vmat({ transparent: true, opacity: fa, roughness: 0.5, depthWrite: false }),
      wave,
      1 / 1.9,
      1.9,
    ),
  );
  fins.renderOrder = 2;
  g.add(fins);
  const tail: THREE.Mesh<any, THREE.MeshStandardMaterial> = new THREE.Mesh(
    tailGeo(d.tail),
    new THREE.MeshStandardMaterial({
      color: d.tailC ? col(d.tailC) : finC,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: fa,
      roughness: 0.5,
    }),
  );
  tail.position.x = -0.47;
  const ts: any = d.tailScale || 1;
  tail.scale.set(ts, ts * d.h * 0.9, 1);
  g.add(tail);
  g.userData.tail = tail;
  if (has(sp, 'bottom') && !has(sp, 'algae')) {
    const bp: any[] = [];
    [1, -1].forEach(sg =>
      bp.push({
        geo: unit.cyl(),
        m: M(0.42, -0.08, sg * 0.05, Math.PI / 2, sg * 0.5, 0, 0.012, 0.22, 0.012),
        color: '#6a5a3a',
      }),
    );
    g.add(new THREE.Mesh(merge(bp), vmat()));
  }
  g.scale.setScalar(s);
  g.userData.baseScale = s;
  return g;
}
