import * as THREE from 'three';

import { domeNormals, leaf, merge, unit } from './geometry';
import { GEO, M, R, stage } from './stage';

// GARDEN
// recipes in metres; P.leafy etc. k = units per metre applied via matrix scale at the end
const GPLANT: Record<string, any> = {
  tomato: (P: any): void => {
    P.stem(1.5, 0.012, '#4b7a2e', 0, 0, 0.05);
    for (let i: number = 0; i < 4; i++)
      P.add(
        unit.cyl(),
        '#4b7a2e',
        M(0, 0.35 + i * 0.3, 0, R(-1.2, -0.8), i * 1.6, 0, 0.008, 0.35, 0.008),
      );
    P.compound(26, 0.32, 1.45, 0.11, 0.06, 5, '#3a7f34');
    P.compound(10, 0.22, 1.2, 0.09, 0.05, 5, '#2f6e2c');
    P.fruit(10, 0.032, '#d23a28', 0.5, 1.3, 0.22, [1, 0.9, 1]);
    P.fruit(4, 0.028, '#8fbf3a', 0.9, 1.4, 0.2, [1, 0.9, 1]);
    P.flower(5, 0.012, '#f2d23a', 0.6, 1.4, 0.2);
    for (let i: number = 0; i < 4; i++) {
      const r: number = 0.15 + i * 0.035;
      P.add(
        GEO.wire || (GEO.wire = new THREE.TorusGeometry(1, 0.012, 4, 24).rotateX(Math.PI / 2)),
        '#8e979c',
        M(0, 0.25 + i * 0.33, 0, 0, 0, 0, r, r, r),
      );
    }
    for (let i: number = 0; i < 3; i++) {
      const a: number = i * 2.09;
      P.add(
        unit.cyl(),
        '#8e979c',
        M(
          Math.cos(a) * 0.17,
          0,
          Math.sin(a) * 0.17,
          Math.cos(a) * 0.06,
          0,
          -Math.sin(a) * 0.06,
          0.0035,
          1.32,
          0.0035,
        ),
      );
    }
  },
  basil: (P: any): void => {
    P.bush(3, 0.35, 0.006, '#4b8a2e');
    P.leaves(18, 0.05, 0.35, leaf(0.07, 0.045, 0.2, 0, 5), '#3fa23a', 0.5);
    P.flower(4, 0.01, '#f4f0ff', 0.3, 0.38, 0.05);
  },
  corn: (P: any): void => {
    P.stem(2.1, 0.02, '#8cb86a', 0, 0, 0.02);
    for (let i: number = 0; i < 9; i++) {
      const y: number = 0.25 + i * 0.2;
      P.add(
        leaf(0.85, 0.07, 0.9, 0.4, 9),
        i % 2 ? '#4e9a3a' : '#5ea844',
        M(0, y, 0, -(Math.PI / 2 - 1.1), i * Math.PI + 0.3, 0),
      );
    }
    for (let i: number = 0; i < 6; i++)
      P.add(unit.cyl(), '#d8c060', M(0, 2.1, 0, R(-0.5, 0.5), i, R(-0.5, 0.5), 0.004, 0.25, 0.004));
    P.add(unit.sph(), '#b8d070', M(0.04, 0.95, 0, 0, 0, 0.2, 0.035, 0.12, 0.035));
    P.add(unit.cyl(), '#d8c8a0', M(0.05, 1.06, 0, 0, 0, 0.6, 0.003, 0.08, 0.003));
  },
  bean: (P: any, c: any): void => {
    if (!c.hasSupport) P.stem(1.9, 0.012, '#8a6a48', 0, 0, 0);
    P.vine(1.8, 0.05, 6, '#4b8a2e');
    P.leaves(18, 0.06, 1.75, leaf(0.075, 0.085, 0.25, 0, 5), '#3f8f3a', 0.45);
    P.fruit(10, 0.006, '#5ca040', 0.5, 1.6, 0.08, [1, 8, 1]);
    P.flower(6, 0.008, '#f4f0ff', 0.4, 1.5, 0.08);
  },
  squash: (P: any): void => {
    for (let i: number = 0; i < 3; i++)
      P.add(unit.cyl(), '#6a9a3a', M(0, 0.03, 0, Math.PI / 2, i * 2.1, 0, 0.015, 0.6, 0.015));
    for (let i: number = 0; i < 7; i++) {
      const a: number = i * 0.9 + R(-0.2, 0.2),
        r: number = R(0.1, 0.5);
      P.add(
        unit.cyl(),
        '#6a9a3a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, -0.3, a, 0, 0.01, 0.38, 0.01),
      );
      P.add(
        leaf(0.3, 0.34, 0.25, 0, 6, 0.3),
        i % 2 ? '#3d8a3a' : '#4a9a42',
        M(Math.cos(a) * r, 0.36, Math.sin(a) * r, -(Math.PI / 2 - 0.25), a + Math.PI / 2, 0),
      );
    }
    P.flower(2, 0.03, '#f2b63a', 0.15, 0.25, 0.45);
    P.fruit(2, 0.11, '#e0882a', 0.06, 0.12, 0.5, [1, 0.75, 1]);
  },
  cucumber: (P: any): void => {
    P.stem(1.3, 0.01, '#8a6a48', 0, 0, 0);
    P.vine(1.25, 0.04, 5, '#4b8a2e');
    P.leaves(12, 0.07, 1.2, leaf(0.14, 0.15, 0.3, 0, 6, 0.3), '#3f8f3a', 0.4);
    P.fruit(4, 0.02, '#3c8a2a', 0.4, 1.1, 0.08, [1, 7, 1]);
    P.flower(5, 0.012, '#f2d23a', 0.4, 1.2, 0.08);
  },
  lettuce: (P: any, c: any): void => {
    for (let i: number = 0; i < 20; i++) {
      const a: number = i * 2.4 + R(-0.1, 0.1),
        inner: boolean = i > 13;
      P.rad(
        leaf(inner ? 0.11 : 0.16, inner ? 0.12 : 0.17, -0.2, R(0.3, 0.7), 8, 0.3),
        inner ? '#c2e47a' : i % 2 ? '#8fca52' : '#a6d868',
        a,
        inner ? R(1.0, 1.3) : R(0.35, 0.8),
        inner ? 0.01 : 0.03,
        1,
        0.0,
      );
    }
    if (c.bolted) {
      P.stem(0.5, 0.008, '#9fd45a', 0, 0, 0);
      P.flower(6, 0.008, '#f2e27a', 0.45, 0.5, 0.03);
    }
  },
  carrot: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28;
      P.add(unit.cyl(), '#4b8a2e', M(0, 0, 0, -(Math.PI / 2 - 1.2), a, 0, 0.004, 0.3, 0.004));
      for (let j: number = 0; j < 10; j++) {
        const t: number = 0.1 + j * 0.09;
        P.add(
          leaf(0.035, 0.012, 0.1, 0, 3, 0),
          '#4faa3a',
          M(
            Math.sin(1.2) * Math.cos(a) * t * 0.36,
            Math.cos(1.2) * t * 0.36 + 0.05 + t * 0.25,
            Math.sin(1.2) * Math.sin(a) * t * 0.36,
            -(Math.PI / 2 - 1.1),
            a + (j % 2 ? 1 : -1),
            0,
          ),
        );
      }
    }
    P.add(unit.sph(), '#e8702a', M(0, 0.005, 0, 0, 0, 0, 0.015, 0.01, 0.015));
  },
  onion: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28;
      P.add(
        unit.taper(),
        '#6a9a7a',
        M(0, 0.02, 0, -R(0.1, 0.35), a, 0, 0.006, R(0.3, 0.42), 0.006),
      );
    }
    P.add(unit.sph(), '#e8e0d0', M(0, 0.01, 0, 0, 0, 0, 0.03, 0.025, 0.03));
  },
  cabbage: (P: any): void => {
    P.add(
      GEO.smoothSph || (GEO.smoothSph = new THREE.SphereGeometry(1, 22, 16)),
      '#b3d08c',
      M(0, 0.13, 0, 0, 0, 0, 0.125, 0.115, 0.125),
    );
    for (let i: number = 0; i < 6; i++) {
      const a: number = (i / 6) * 6.28;
      P.rad(leaf(0.2, 0.21, -0.65, 0, 8, 0.3), '#a6c888', a, 1.3, 0.05, 1, 0.04);
    }
    for (let i: number = 0; i < 8; i++) {
      const a: number = (i / 8) * 6.28 + 0.3;
      P.rad(
        leaf(0.34, 0.32, -0.3, R(-0.2, 0.2), 8, 0.35),
        i % 2 ? '#6f9a8a' : '#7aa690',
        a,
        R(0.55, 0.8),
        0.07,
        1,
        0.02,
      );
    }
  },
  kale: (P: any): void => {
    P.stem(0.2, 0.012, '#5a7a5a', 0, 0, 0);
    for (let i: number = 0; i < 9; i++) {
      const a: number = (i / 9) * 6.28;
      P.rad(leaf(0.35, 0.12, -0.1, R(1, 1.8), 9, 0.35), '#3f6a52', a, R(1, 1.3), 0.02, 1, 0.18);
    }
  },
  pea: (P: any): void => {
    P.stem(1.5, 0.01, '#8a6a48', 0, 0, 0);
    P.vine(1.45, 0.04, 5, '#5a9a3a');
    P.leaves(20, 0.045, 1.4, leaf(0.045, 0.035, 0.2, 0, 4), '#5aa84a', 0.35);
    P.flower(6, 0.01, '#fafaff', 0.5, 1.3, 0.06);
    P.fruit(8, 0.006, '#5ca040', 0.5, 1.3, 0.06, [1, 6, 1]);
  },
  potato: (P: any): void => {
    P.bush(5, 0.55, 0.008, '#4b7a2e');
    P.compound(16, 0.2, 0.55, 0.08, 0.05, 5, '#3f8f3a');
    P.flower(5, 0.012, '#f0eaff', 0.5, 0.6, 0.15);
  },
  strawberry: (P: any): void => {
    for (let i: number = 0; i < 6; i++) {
      const a: number = (i / 6) * 6.28;
      P.add(unit.cyl(), '#5a8a3a', M(0, 0, 0, -(Math.PI / 2 - 1.0), a, 0, 0.004, 0.12, 0.004));
      for (let j: number = 0; j < 3; j++)
        P.add(
          leaf(0.05, 0.045, 0.1, 0, 4),
          '#3f8f3a',
          M(
            Math.cos(a) * 0.07,
            0.1,
            Math.sin(a) * 0.07,
            -(Math.PI / 2 - 0.6),
            a + (j - 1) * 0.9,
            0,
          ),
        );
    }
    P.flower(3, 0.01, '#ffffff', 0.05, 0.1, 0.1);
    P.fruit(5, 0.018, '#d8302e', 0.03, 0.06, 0.12, [1, 1.3, 1]);
  },
  blueberry: (P: any): void => {
    P.stem(0.5, 0.012, '#6a4a30', 0, 0, 0);
    for (let i: number = 0; i < 8; i++)
      P.add(
        unit.cyl(),
        '#6a4a30',
        M(0, 0.2 + i * 0.04, 0, R(-0.9, -0.5), i * 0.8, 0, 0.005, R(0.35, 0.6), 0.005),
      );
    P.leaves(60, 0.45, 1.1, leaf(0.04, 0.02, 0.1, 0, 4), '#4f8a3a', 0.5);
    P.fruit(16, 0.01, '#3a4aa0', 0.5, 1.0, 0.4, [1, 1, 1]);
  },
  nasturtium: (P: any): void => {
    for (let i: number = 0; i < 8; i++) {
      const a: number = i * 0.8,
        r: number = R(0.05, 0.2);
      P.add(
        unit.cyl(),
        '#6aa83a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, R(-0.4, 0.4), a, 0, 0.004, 0.15, 0.004),
      );
      P.add(
        unit.disc(),
        '#5fa83a',
        M(Math.cos(a) * r, 0.15, Math.sin(a) * r, R(-0.3, 0.3), 0, R(-0.3, 0.3), 0.05, 1, 0.05),
      );
    }
    for (let i: number = 0; i < 5; i++) {
      const a: number = i * 1.3;
      P.add(
        unit.cone(),
        i % 2 ? '#f07a2a' : '#f2c03a',
        M(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12, -0.4, a, 0, 0.025, 0.03, 0.025),
      );
    }
  },
  marigold: (P: any): void => {
    P.bush(5, 0.25, 0.005, '#4b8a2e');
    P.leaves(20, 0.05, 0.25, leaf(0.05, 0.012, 0.1, 0, 3, 0), '#3f8f3a', 0.4);
    for (let i: number = 0; i < 6; i++) {
      const a: number = i * 1.05,
        r: number = R(0.03, 0.1);
      P.add(
        unit.sph(),
        i % 2 ? '#f2a02a' : '#e8c43a',
        M(Math.cos(a) * r, 0.27, Math.sin(a) * r, 0, 0, 0, 0.025, 0.016, 0.025),
      );
      P.add(unit.sph(), '#b86a1a', M(Math.cos(a) * r, 0.28, Math.sin(a) * r, 0, 0, 0, 0.008));
    }
  },
  mint: (P: any): void => {
    P.bush(6, 0.45, 0.006, '#5a8a4a');
    P.leaves(26, 0.06, 0.45, leaf(0.06, 0.035, 0.15, 0, 5, 0.3), '#3f9a3a', 0.55);
    for (let i: number = 0; i < 4; i++)
      P.add(unit.cyl(), '#9a6ad8', M(R(-0.1, 0.1), 0.44, R(-0.1, 0.1), 0, 0, 0, 0.01, 0.06, 0.01));
  },
  fennel: (P: any): void => {
    P.bush(4, 1.4, 0.012, '#7fb84a');
    for (let i: number = 0; i < 40; i++) {
      const y: number = R(0.3, 1.3),
        a: number = stage.rng() * 6.28;
      P.add(
        leaf(0.14, 0.006, 0.3, 0, 4, 0),
        '#8cc85a',
        M(Math.cos(a) * 0.03, y, Math.sin(a) * 0.03, -(Math.PI / 2 - R(0.3, 1.2)), a, 0),
      );
    }
    P.umbel(4, 1.4, 0.1, '#f2d23a');
  },
  dill: (P: any): void => {
    P.bush(3, 0.9, 0.008, '#7fb84a');
    for (let i: number = 0; i < 28; i++) {
      const y: number = R(0.2, 0.85),
        a: number = stage.rng() * 6.28;
      P.add(
        leaf(0.1, 0.006, 0.3, 0, 4, 0),
        '#8cc85a',
        M(Math.cos(a) * 0.02, y, Math.sin(a) * 0.02, -(Math.PI / 2 - R(0.3, 1.2)), a, 0),
      );
    }
    P.umbel(3, 0.9, 0.08, '#f2e04a');
  },
  borage: (P: any): void => {
    P.bush(3, 0.6, 0.01, '#6a9a5a');
    P.leaves(10, 0.08, 0.5, leaf(0.14, 0.09, 0.3, 0, 6), '#6f9a62', 0.5);
    for (let i: number = 0; i < 10; i++) {
      const a: number = i * 0.65,
        r: number = R(0.05, 0.18);
      P.add(
        unit.cone(),
        '#5a8ee8',
        M(Math.cos(a) * r, R(0.45, 0.62), Math.sin(a) * r, Math.PI - 0.4, a, 0, 0.018, 0.02, 0.018),
      );
    }
  },
  sunflower: (P: any): void => {
    P.stem(2.4, 0.03, '#5a8a3a', 0, 0, 0);
    for (let i: number = 0; i < 10; i++)
      P.add(
        leaf(0.26, 0.22, 0.4, 0, 6, 0.2),
        '#3f8a3a',
        M(0, 0.3 + i * 0.2, 0, -(Math.PI / 2 - 0.7), i * 2.4, 0),
      );
    const hy: number = 2.45;
    P.add(
      new THREE.CylinderGeometry(0.14, 0.12, 0.04, 16),
      '#5a3a1a',
      M(0.06, hy, 0, 0, 0, -Math.PI / 2 + 0.5, 1),
    );
    for (let i: number = 0; i < 20; i++) {
      const a: number = (i / 20) * 6.28;
      P.add(
        leaf(0.13, 0.045, 0.1, 0, 4, 0),
        '#f2c02a',
        M(0.06 + Math.cos(0.5) * 0.02, hy, 0, Math.PI / 2 + 0.5, 0, 0)
          .multiply(new THREE.Matrix4().makeRotationZ(a))
          .multiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0)),
      );
    }
  },
  lavender: (P: any): void => {
    for (let i: number = 0; i < 60; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.22;
      P.add(
        unit.cyl(),
        '#8aa08a',
        M(
          Math.cos(a) * r,
          0,
          Math.sin(a) * r,
          -(Math.PI / 2 - R(0.8, 1.4)),
          a,
          0,
          0.004,
          0.2,
          0.004,
        ),
      );
    }
    for (let i: number = 0; i < 24; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.2;
      P.add(
        unit.cyl(),
        '#8aa08a',
        M(Math.cos(a) * r, 0.1, Math.sin(a) * r, R(-0.2, 0.2), a, R(-0.2, 0.2), 0.003, 0.42, 0.003),
      );
      P.add(
        unit.cyl(),
        '#8a5fd8',
        M(Math.cos(a) * r, 0.5, Math.sin(a) * r, 0, 0, 0, 0.012, 0.09, 0.012),
      );
    }
  },
  rosemary: (P: any): void => {
    P.bush(6, 0.7, 0.008, '#6a5a3a');
    for (let i: number = 0; i < 90; i++) {
      const y: number = R(0.05, 0.7),
        a: number = stage.rng() * 6.28,
        r: number = R(0, 0.12);
      P.add(
        unit.cyl(),
        '#5f8060',
        M(
          Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          -(Math.PI / 2 - R(0.6, 1.3)),
          a,
          0,
          0.003,
          0.035,
          0.003,
        ),
      );
    }
  },
  clover: (P: any): void => {
    for (let i: number = 0; i < 40; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.28;
      P.add(
        unit.cyl(),
        '#5a9a3a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, R(-0.3, 0.3), a, 0, 0.003, 0.08, 0.003),
      );
      for (let j: number = 0; j < 3; j++)
        P.add(
          unit.disc(),
          '#4faa3a',
          M(
            Math.cos(a) * r + Math.cos(j * 2.1) * 0.012,
            0.08,
            Math.sin(a) * r + Math.sin(j * 2.1) * 0.012,
            0,
            0,
            0,
            0.012,
            1,
            0.012,
          ),
        );
    }
    for (let i: number = 0; i < 8; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.25;
      P.add(unit.sph(), '#f8f8f0', M(Math.cos(a) * r, 0.1, Math.sin(a) * r, 0, 0, 0, 0.015));
    }
  },
};
Object.assign(GPLANT, {
  pepper: (P: any): void => {
    P.stem(0.7, 0.01, '#4b7a2e', 0, 0, 0.05);
    P.bush(3, 0.5, 0.006, '#4b7a2e');
    P.leaves(16, 0.2, 0.65, leaf(0.09, 0.05, 0.2, 0, 5), '#3f8f3a', 0.5);
    P.fruit(6, 0.035, '#d83a2a', 0.25, 0.55, 0.15, [1, 1.3, 1]);
    P.flower(4, 0.01, '#ffffff', 0.3, 0.6, 0.15);
  },
  chilipepper: (P: any): void => {
    P.stem(0.6, 0.01, '#4b7a2e', 0, 0, 0.05);
    P.bush(3, 0.45, 0.006, '#4b7a2e');
    P.leaves(16, 0.18, 0.55, leaf(0.07, 0.035, 0.2, 0, 5), '#3f8f3a', 0.5);
    P.fruit(12, 0.01, '#e02a2a', 0.25, 0.5, 0.15, [1, 4, 1]);
    P.flower(4, 0.008, '#ffffff', 0.3, 0.5, 0.15);
  },
  eggplant: (P: any): void => {
    P.stem(0.8, 0.012, '#5a5a7a', 0, 0, 0.05);
    P.bush(3, 0.6, 0.007, '#5a5a7a');
    P.leaves(12, 0.25, 0.75, leaf(0.16, 0.1, 0.25, 0, 5), '#4a7a4a', 0.4);
    P.fruit(3, 0.05, '#3a1a4a', 0.2, 0.5, 0.15, [1, 1.7, 1]);
    P.flower(3, 0.015, '#9a6ad8', 0.4, 0.7, 0.15);
  },
  zucchini: (P: any): void => {
    GPLANT.squash(P);
  },
  pumpkin: (P: any): void => {
    for (let i: number = 0; i < 4; i++)
      P.add(unit.cyl(), '#6a9a3a', M(0, 0.03, 0, Math.PI / 2, i * 1.6, 0, 0.02, 0.9, 0.02));
    for (let i: number = 0; i < 9; i++) {
      const a: number = i * 0.7 + R(-0.2, 0.2),
        r: number = R(0.1, 0.8);
      P.add(
        unit.cyl(),
        '#6a9a3a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, -0.3, a, 0, 0.012, 0.42, 0.012),
      );
      P.add(
        leaf(0.35, 0.4, 0.25, 0, 6, 0.3),
        i % 2 ? '#3d8a3a' : '#4a9a42',
        M(Math.cos(a) * r, 0.4, Math.sin(a) * r, -(Math.PI / 2 - 0.25), a + Math.PI / 2, 0),
      );
    }
    P.flower(2, 0.035, '#f2b63a', 0.15, 0.3, 0.6);
    P.fruit(2, 0.2, '#e08a2a', 0.1, 0.2, 0.7, [1, 0.7, 1]);
  },
  melon: (P: any): void => {
    GPLANT.squash(P);
  },
  watermelon: (P: any): void => {
    GPLANT.squash(P);
    P.fruit(2, 0.11, '#2f6a2a', 0.02, 0.1, 0.45, [1.35, 1, 1]);
  },
  brussels: (P: any): void => {
    P.stem(0.85, 0.022, '#7fa06a', 0, 0, 0.02);
    for (let i: number = 0; i < 16; i++) {
      const a: number = i * 2.4,
        y: number = 0.12 + i * 0.042;
      P.add(unit.sph(), '#8cbc5a', M(Math.cos(a) * 0.03, y, Math.sin(a) * 0.03, 0, 0, 0, 0.022));
    }
    for (let i: number = 0; i < 8; i++) {
      const a: number = (i / 8) * 6.28;
      P.rad(leaf(0.24, 0.15, -0.1, R(0.6, 1.2), 7, 0.3), '#4f7a5a', a, R(0.7, 1.1), 0.02, 1, 0.8);
    }
  },
  kohlrabi: (P: any): void => {
    P.add(unit.sph(), '#b8d890', M(0, 0.07, 0, 0, 0, 0, 0.07, 0.065, 0.07));
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28;
      P.add(
        unit.cyl(),
        '#a8c880',
        M(
          Math.cos(a) * 0.04,
          0.08,
          Math.sin(a) * 0.04,
          -(Math.PI / 2 - 0.8),
          a,
          0,
          0.004,
          0.18,
          0.004,
        ),
      );
      P.rad(leaf(0.13, 0.09, -0.1, 0.3, 6, 0.3), '#5a8a6a', a, 0.8, 0.12, 1, 0.2);
    }
  },
  turnip: (P: any): void => {
    for (let i: number = 0; i < 8; i++) {
      const a: number = (i / 8) * 6.28;
      P.rad(leaf(0.18, 0.07, 0.1, R(0.4, 1), 6), '#4a8a3a', a, R(0.7, 1.1), 0.01, 1, 0.02);
    }
    P.add(unit.sph(), '#f0ecf0', M(0, 0.02, 0, 0, 0, 0, 0.04, 0.035, 0.04));
    P.add(unit.sph(), '#9a4a8a', M(0, 0.045, 0, 0, 0, 0, 0.036, 0.018, 0.036));
  },
  arugula: (P: any): void => {
    for (let i: number = 0; i < 12; i++) {
      const a: number = (i / 12) * 6.28 + R(-0.2, 0.2);
      P.rad(
        leaf(0.12, 0.04, -0.1, R(0.6, 1.4), 7, 0.4),
        i % 2 ? '#3f7a32' : '#4a8a3a',
        a,
        R(0.6, 1.1),
        0.01,
        1,
        0,
      );
    }
  },
  spinach: (P: any): void => {
    for (let i: number = 0; i < 11; i++) {
      const a: number = (i / 11) * 6.28 + R(-0.2, 0.2);
      P.rad(leaf(0.13, 0.09, -0.15, R(0.1, 0.4), 6, 0.3), '#3a7a3a', a, R(0.6, 1.2), 0.02, 1, 0);
    }
  },
  chard: (P: any): void => {
    for (let i: number = 0; i < 9; i++) {
      const a: number = (i / 9) * 6.28;
      P.add(
        unit.cyl(),
        i % 2 ? '#d8402e' : '#f2d23a',
        M(0, 0, 0, -(Math.PI / 2 - 1.1), a, 0, 0.01, 0.22, 0.01),
      );
      P.add(
        leaf(0.3, 0.16, 0.2, R(0.2, 0.6), 7, 0.35),
        '#2a7a3a',
        M(
          Math.sin(1.1) * Math.cos(a) * 0.2,
          Math.cos(1.1) * 0.2 + 0.02,
          Math.sin(1.1) * Math.sin(a) * 0.2,
          -(Math.PI / 2 - 1.0),
          -a + Math.PI / 2,
          0,
        ),
      );
    }
  },
  radish: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28;
      P.rad(leaf(0.12, 0.06, 0.1, 0, 5), '#4a9a3a', a, R(0.7, 1.2), 0.01, 1, 0);
    }
    P.add(unit.sph(), '#e03a4a', M(0, 0.015, 0, 0, 0, 0, 0.018, 0.02, 0.018));
  },
  beet: (P: any): void => {
    for (let i: number = 0; i < 8; i++) {
      const a: number = (i / 8) * 6.28;
      P.add(unit.cyl(), '#a02a4a', M(0, 0, 0, -(Math.PI / 2 - 1.1), a, 0, 0.006, 0.12, 0.006));
      P.add(
        leaf(0.16, 0.09, 0.15, 0.2, 6, 0.3),
        '#3a7a3a',
        M(
          Math.sin(1.1) * Math.cos(a) * 0.11,
          Math.cos(1.1) * 0.11 + 0.02,
          Math.sin(1.1) * Math.sin(a) * 0.11,
          -(Math.PI / 2 - 1.0),
          -a + Math.PI / 2,
          0,
        ),
      );
    }
    P.add(unit.sph(), '#6a1a4a', M(0, 0.02, 0, 0, 0, 0, 0.035, 0.03, 0.035));
  },
  broccoli: (P: any): void => {
    P.stem(0.3, 0.015, '#7fae6a', 0, 0, 0);
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28;
      P.rad(leaf(0.25, 0.16, 0.1, 0, 7, 0.3), '#5a8a6a', a, R(0.5, 0.9), 0.04, 1, 0.1);
    }
    P.add(unit.sph(), '#3a7a3a', M(0, 0.36, 0, 0, 0, 0, 0.1, 0.07, 0.1));
  },
  cauliflower: (P: any): void => {
    for (let i: number = 0; i < 8; i++) {
      const a: number = (i / 8) * 6.28;
      P.rad(leaf(0.3, 0.18, -0.3, 0, 7, 0.3), '#7fae6a', a, R(0.9, 1.2), 0.05, 1, 0.02);
    }
    P.add(unit.sph(), '#f0f0e0', M(0, 0.15, 0, 0, 0, 0, 0.11, 0.08, 0.11));
  },
  garlic: (P: any): void => {
    for (let i: number = 0; i < 6; i++) {
      const a: number = (i / 6) * 6.28;
      P.add(leaf(0.45, 0.02, 0.3, 0, 6, 0), '#5a9a6a', M(0, 0.02, 0, -R(0.1, 0.4), a, 0));
    }
    P.add(unit.sph(), '#f0ece0', M(0, 0.01, 0, 0, 0, 0, 0.02));
  },
  leek: (P: any): void => {
    P.add(unit.cyl(), '#e8f0e0', M(0, 0, 0, 0, 0, 0, 0.015, 0.2, 0.015));
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28;
      P.add(leaf(0.4, 0.05, 0.35, 0, 6, 0), '#4a8a6a', M(0, 0.15, 0, -R(0.2, 0.6), a, 0));
    }
  },
  okra: (P: any): void => {
    P.stem(1.5, 0.015, '#5a8a3a', 0, 0, 0.03);
    P.leaves(10, 0.2, 1.4, leaf(0.16, 0.16, 0.2, 0, 6, 0.3), '#3f8f3a', 0.4);
    for (let i: number = 0; i < 8; i++) {
      const a: number = i * 0.9;
      P.add(
        unit.cone(),
        '#5aa040',
        M(Math.cos(a) * 0.03, 0.6 + i * 0.1, Math.sin(a) * 0.03, -0.4, a, 0, 0.012, 0.12, 0.012),
      );
    }
    P.flower(3, 0.015, '#f2e08a', 0.8, 1.4, 0.05);
  },
  bushbean: (P: any): void => {
    P.bush(3, 0.45, 0.006, '#4b8a2e');
    P.leaves(16, 0.15, 0.45, leaf(0.07, 0.08, 0.25, 0, 5), '#3f8f3a', 0.45);
    P.fruit(8, 0.005, '#5ca040', 0.15, 0.4, 0.12, [1, 7, 1]);
    P.flower(5, 0.008, '#f4f0ff', 0.2, 0.45, 0.12);
  },
  sweetpotato: (P: any): void => {
    for (let i: number = 0; i < 4; i++)
      P.add(unit.cyl(), '#6a4a5a', M(0, 0.03, 0, Math.PI / 2, i * 1.6, 0, 0.01, 0.7, 0.01));
    for (let i: number = 0; i < 14; i++) {
      const a: number = i * 0.75,
        r: number = R(0.1, 0.65);
      P.add(
        leaf(0.09, 0.1, 0.2, 0, 5),
        '#4a8a3a',
        M(Math.cos(a) * r, 0.08, Math.sin(a) * r, -(Math.PI / 2 - 0.6), a, 0),
      );
    }
  },
  asparagus: (P: any): void => {
    P.bush(6, 1.4, 0.008, '#5a9a4a');
    for (let i: number = 0; i < 50; i++) {
      const y: number = R(0.4, 1.4),
        a: number = stage.rng() * 6.28,
        r: number = R(0, 0.12);
      P.add(
        unit.cyl(),
        '#6ab04a',
        M(
          Math.cos(a) * r,
          y,
          Math.sin(a) * r,
          -(Math.PI / 2 - R(0.4, 1.2)),
          a,
          0,
          0.003,
          0.12,
          0.003,
        ),
      );
    }
  },
  chives: (P: any): void => {
    for (let i: number = 0; i < 30; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.05;
      P.add(
        unit.cyl(),
        '#4a9a4a',
        M(
          Math.cos(a) * r,
          0,
          Math.sin(a) * r,
          R(-0.2, 0.2),
          a,
          R(-0.2, 0.2),
          0.004,
          R(0.2, 0.32),
          0.004,
        ),
      );
    }
    for (let i: number = 0; i < 5; i++) {
      const a: number = stage.rng() * 6.28;
      P.add(unit.sph(), '#b06ad8', M(Math.cos(a) * 0.04, 0.33, Math.sin(a) * 0.04, 0, 0, 0, 0.018));
    }
  },
  parsley: (P: any): void => {
    P.bush(5, 0.28, 0.005, '#4a9a3a');
    P.leaves(22, 0.1, 0.3, leaf(0.04, 0.03, 0.1, 0, 3, 0), '#2a7a2a', 0.6);
  },
  cilantro: (P: any): void => {
    P.bush(4, 0.35, 0.005, '#5aa83a');
    P.leaves(18, 0.1, 0.35, leaf(0.04, 0.035, 0.1, 0, 3, 0), '#3f9a3a', 0.6);
    P.umbel(2, 0.4, 0.03, '#f4f4f4');
  },
  thyme: (P: any): void => {
    for (let i: number = 0; i < 40; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.18;
      P.add(
        unit.cyl(),
        '#6a8a6a',
        M(
          Math.cos(a) * r,
          0,
          Math.sin(a) * r,
          -(Math.PI / 2 - R(0.5, 1.3)),
          a,
          0,
          0.003,
          0.15,
          0.003,
        ),
      );
    }
    for (let i: number = 0; i < 12; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.16;
      P.add(unit.sph(), '#d08ad8', M(Math.cos(a) * r, 0.14, Math.sin(a) * r, 0, 0, 0, 0.01));
    }
  },
  sage: (P: any): void => {
    P.bush(5, 0.45, 0.008, '#8a8a7a');
    P.leaves(18, 0.18, 0.45, leaf(0.08, 0.035, 0.15, 0, 5), '#8a9a8a', 0.5);
    for (let i: number = 0; i < 5; i++)
      P.add(unit.cyl(), '#7a5ad8', M(R(-0.1, 0.1), 0.42, R(-0.1, 0.1), 0, 0, 0, 0.008, 0.1, 0.008));
  },
  oregano: (P: any): void => {
    for (let i: number = 0; i < 8; i++) {
      const a: number = i * 0.8,
        r: number = R(0.05, 0.3);
      P.add(
        unit.cyl(),
        '#4a8a4a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, -(Math.PI / 2 - 1.0), a, 0, 0.005, 0.35, 0.005),
      );
    }
    P.leaves(26, 0.3, 0.3, leaf(0.035, 0.025, 0.1, 0, 3, 0), '#4a8a4a', 0.4);
    for (let i: number = 0; i < 10; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.28;
      P.add(unit.sph(), '#e09ad0', M(Math.cos(a) * r, 0.3, Math.sin(a) * r, 0, 0, 0, 0.012));
    }
  },
  chamomile: (P: any): void => {
    P.bush(4, 0.38, 0.005, '#6aa84a');
    for (let i: number = 0; i < 24; i++) {
      const y: number = R(0.05, 0.3),
        a: number = stage.rng() * 6.28;
      P.add(
        leaf(0.06, 0.005, 0.2, 0, 3, 0),
        '#6aa84a',
        M(0, y, 0, -(Math.PI / 2 - R(0.4, 1.2)), a, 0),
      );
    }
    for (let i: number = 0; i < 8; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.12;
      P.add(
        unit.sph(),
        '#ffffff',
        M(Math.cos(a) * r, 0.4, Math.sin(a) * r, 0, 0, 0, 0.02, 0.008, 0.02),
      );
      P.add(unit.sph(), '#f2c02a', M(Math.cos(a) * r, 0.41, Math.sin(a) * r, 0, 0, 0, 0.008));
    }
  },
  raspberry: (P: any): void => {
    for (let i: number = 0; i < 5; i++) {
      const a: number = i * 1.3;
      P.add(
        unit.cyl(),
        '#7a5a4a',
        M(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08, -R(0.1, 0.3), a, 0, 0.008, R(1.2, 1.6), 0.008),
      );
    }
    P.leaves(30, 0.25, 1.4, leaf(0.07, 0.045, 0.2, 0, 4), '#3f8f3a', 0.4);
    P.fruit(14, 0.014, '#d8302e', 0.6, 1.4, 0.25, [1, 1.2, 1]);
    P.flower(6, 0.01, '#ffffff', 0.8, 1.4, 0.25);
  },
  rhubarb: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28;
      P.add(unit.cyl(), '#d8402e', M(0, 0, 0, -(Math.PI / 2 - 1.1), a, 0, 0.015, 0.5, 0.015));
      P.add(
        leaf(0.45, 0.4, 0.3, 0, 7, 0.3),
        '#3a7a3a',
        M(
          Math.sin(1.1) * Math.cos(a) * 0.45,
          Math.cos(1.1) * 0.45 + 0.02,
          Math.sin(1.1) * Math.sin(a) * 0.45,
          -(Math.PI / 2 - 0.6),
          -a + Math.PI / 2,
          0,
        ),
      );
    }
  },
  zinnia: (P: any): void => {
    P.bush(4, 0.6, 0.007, '#4b8a2e');
    P.leaves(14, 0.12, 0.55, leaf(0.08, 0.04, 0.15, 0, 4), '#3f8f3a', 0.5);
    for (let i: number = 0; i < 5; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.12;
      const c: string = ['#e04a7a', '#f2a02a', '#e8e04a', '#d83a2a'][i % 4];
      P.add(unit.sph(), c, M(Math.cos(a) * r, 0.62, Math.sin(a) * r, 0, 0, 0, 0.035, 0.015, 0.035));
      P.add(unit.sph(), '#f2d23a', M(Math.cos(a) * r, 0.63, Math.sin(a) * r, 0, 0, 0, 0.01));
    }
  },
  cosmos: (P: any): void => {
    P.bush(4, 1.1, 0.006, '#5a9a4a');
    for (let i: number = 0; i < 36; i++) {
      const y: number = R(0.2, 1.0),
        a: number = stage.rng() * 6.28;
      P.add(
        leaf(0.1, 0.006, 0.2, 0, 3, 0),
        '#5a9a4a',
        M(0, y, 0, -(Math.PI / 2 - R(0.4, 1.2)), a, 0),
      );
    }
    for (let i: number = 0; i < 7; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.15;
      P.add(
        unit.sph(),
        i % 2 ? '#f08ab0' : '#ffffff',
        M(Math.cos(a) * r, R(0.9, 1.2), Math.sin(a) * r, 0, 0, 0, 0.04, 0.01, 0.04),
      );
      P.add(
        unit.sph(),
        '#f2c02a',
        M(Math.cos(a) * r, R(0.9, 1.2) + 0.01, Math.sin(a) * r, 0, 0, 0, 0.01),
      );
    }
  },
  calendula: (P: any): void => {
    P.bush(4, 0.35, 0.006, '#4b8a2e');
    P.leaves(14, 0.12, 0.35, leaf(0.08, 0.03, 0.15, 0, 4), '#4f9a3a', 0.5);
    for (let i: number = 0; i < 6; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.12;
      P.add(
        unit.sph(),
        '#f2a02a',
        M(Math.cos(a) * r, 0.37, Math.sin(a) * r, 0, 0, 0, 0.03, 0.012, 0.03),
      );
    }
  },
  alyssum: (P: any): void => {
    for (let i: number = 0; i < 30; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.2;
      P.add(
        unit.cyl(),
        '#5a9a4a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, R(-0.5, 0.5), a, 0, 0.003, 0.08, 0.003),
      );
      P.add(unit.sph(), '#ffffff', M(Math.cos(a) * r, 0.09, Math.sin(a) * r, 0, 0, 0, 0.014));
    }
  },
  yarrow: (P: any): void => {
    P.bush(4, 0.6, 0.006, '#5a9a4a');
    for (let i: number = 0; i < 30; i++) {
      const y: number = R(0.05, 0.4),
        a: number = stage.rng() * 6.28;
      P.add(
        leaf(0.09, 0.012, 0.2, 0, 3, 0),
        '#5a9a4a',
        M(0, y, 0, -(Math.PI / 2 - R(0.4, 1.1)), a, 0),
      );
    }
    P.umbel(3, 0.62, 0.05, '#f4f0e0');
  },
});
export function buildGardenPlant(id: string, variant: any, ctx: any): any {
  const key: string = 'GP' + id + variant + (ctx.hasSupport ? 's' : '') + (ctx.bolted ? 'b' : '');
  if (GEO[key]) return GEO[key];
  const parts: Record<string, any[]> = { foliage: [], fruit: [], flower: [] };
  let cur: any[] = parts.foliage;
  const P: any = {
    add: (geo: any, color: any, m: any): number => cur.push({ geo, color, m }),
    rad: (geo: any, color: any, a: number, e: number, r0: number, sc: any, y0: any): number =>
      cur.push({
        geo,
        color,
        m: M(
          Math.cos(a) * r0,
          y0 || 0,
          Math.sin(a) * r0,
          -(Math.PI / 2 - e),
          -a + Math.PI / 2,
          0,
          sc,
          sc,
          sc,
        ),
      }),
    stem: (h: any, r: any, c: any, x: any, z: any, wob: number): number =>
      cur.push({
        geo: unit.cyl(),
        color: c,
        m: M(x, 0, z, R(-wob, wob), 0, R(-wob, wob), r, h, r),
      }),
    bush: (n: number, h: number, r: any, c: any): void => {
      for (let i: number = 0; i < n; i++) {
        const a: number = (i / n) * 6.28;
        cur.push({
          geo: unit.cyl(),
          color: c,
          m: M(0, 0, 0, -R(0.15, 0.4), a, 0, r, h * R(0.75, 1), r),
        });
      }
    },
    leaves: (n: number, rad: number, h: number, geo: any, c: any, elev: number): void => {
      for (let i: number = 0; i < n; i++) {
        const a: number = stage.rng() * 6.28,
          y: number = R(0.08, 1) * h,
          r: number = rad * R(0.3, 1);
        cur.push({
          geo,
          color: c,
          m: M(
            Math.cos(a) * r,
            y,
            Math.sin(a) * r,
            -(Math.PI / 2 - R(elev - 0.3, elev + 0.4)),
            -a + Math.PI / 2,
            0,
          ),
        });
      }
    },
    compound: (n: number, rad: number, h: number, ll: any, lw: any, k: number, c: any): void => {
      for (let i: number = 0; i < n; i++) {
        const a: number = stage.rng() * 6.28,
          y: number = R(0.15, 1) * h,
          r: number = rad * R(0.4, 1);
        for (let j: number = 0; j < k; j++) {
          const t: number = j / (k - 1);
          cur.push({
            geo: leaf(ll, lw, 0.2, 0, 4),
            color: c,
            m: M(
              Math.cos(a) * (r + t * 0.12),
              y - t * 0.04,
              Math.sin(a) * (r + t * 0.12),
              -(Math.PI / 2 - 0.4),
              -a + Math.PI / 2 + (j % 2 ? 0.9 : -0.9),
              0,
            ),
          });
        }
      }
    },
    vine: (h: number, r: number, turns: number, c: any): void => {
      const n: number = Math.round(h * 30);
      for (let i: number = 0; i < n; i++) {
        const t: number = i / n,
          a: number = t * turns * 6.28;
        cur.push({
          geo: unit.cyl(),
          color: c,
          m: M(Math.cos(a) * r, t * h, Math.sin(a) * r, 0.3, -a, 0, 0.006, (h / n) * 1.4, 0.006),
        });
      }
    },
    umbel: (n: number, h: any, r: number, c: any): void => {
      for (let i: number = 0; i < n; i++) {
        const a: number = i * 1.6,
          x: number = Math.cos(a) * 0.08,
          z: number = Math.sin(a) * 0.08;
        for (let j: number = 0; j < 10; j++) {
          const b: number = (j / 10) * 6.28;
          cur.push({
            geo: unit.sph(),
            color: c,
            m: M(x + Math.cos(b) * r, h, z + Math.sin(b) * r, 0, 0, 0, 0.009),
          });
        }
      }
    },
    fruit: (n: number, r: number, c: any, y0: number, y1: number, rad: number, sc: any): void => {
      cur = parts.fruit;
      for (let i: number = 0; i < n; i++) {
        const a: number = stage.rng() * 6.28,
          rr: number = rad * R(0.3, 1);
        cur.push({
          geo: unit.sph(),
          color: c,
          m: M(
            Math.cos(a) * rr,
            R(y0, y1),
            Math.sin(a) * rr,
            R(-0.4, 0.4),
            0,
            R(-0.4, 0.4),
            r * sc[0],
            r * sc[1],
            r * sc[2],
          ),
        });
      }
      cur = parts.foliage;
    },
    flower: (n: number, r: any, c: any, y0: number, y1: number, rad: number): void => {
      cur = parts.flower;
      for (let i: number = 0; i < n; i++) {
        const a: number = stage.rng() * 6.28,
          rr: number = rad * R(0.3, 1);
        cur.push({
          geo: unit.sph(),
          color: c,
          m: M(Math.cos(a) * rr, R(y0, y1), Math.sin(a) * rr, 0, 0, 0, r),
        });
      }
      cur = parts.foliage;
    },
  };
  (GPLANT[id] || GPLANT.basil)(P, ctx);
  const fg: THREE.BufferGeometry = merge(parts.foliage);
  domeNormals(fg, 0.42);
  return (GEO[key] = {
    foliage: fg,
    fruit: parts.fruit.length ? merge(parts.fruit) : null,
    flower: parts.flower.length ? merge(parts.flower) : null,
  });
}
