import { leaf, merge, unit } from './geometry';
import { GEO, M, R, stage } from './stage';

// aquatic plant recipes (units: scene; a stand ~1–2.6 tall)
const AQPLANT: Record<string, any> = {
  anubias: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28 + R(-0.3, 0.3),
        e: number = R(0.35, 0.9),
        ln: number = R(0.5, 0.8);
      P.add(
        unit.cyl(),
        '#2f5a2a',
        M(0, 0.05, 0, -(Math.PI / 2 - e) * 0.8, a, 0, 0.025, ln * 0.6, 0.025),
      );
      P.rad(leaf(0.75, 0.5, 0.25, 0, 7), '#1d5e2c', a, e, ln * 0.5, 0.9, 0.04);
    }
    P.add(unit.cyl(), '#5a4a30', M(0, 0, 0, Math.PI / 2, 0, 0, 0.06, 0.5, 0.06));
  },
  javafern: (P: any): void => {
    for (let i: number = 0; i < 9; i++) {
      const a: number = (i / 9) * 6.28 + R(-0.2, 0.2);
      P.rad(
        leaf(1.5, 0.24, 0.35, R(-0.3, 0.3), 9),
        i % 2 ? '#2f7a3a' : '#3a8a45',
        a,
        R(0.7, 1.25),
        0.05,
        1,
        0.05,
      );
    }
  },
  sword: (P: any): void => {
    for (let i: number = 0; i < 10; i++) {
      const a: number = (i / 10) * 6.28 + R(-0.2, 0.2);
      P.rad(
        leaf(1.7, 0.42, 0.3, 0, 9),
        i % 3 ? '#3d9a3f' : '#5cb24a',
        a,
        R(0.6, 1.3),
        0.05,
        R(0.85, 1.05),
        0.08,
      );
    }
  },
  vallis: (P: any): void => {
    for (let i: number = 0; i < 9; i++) {
      const a: number = stage.rng() * 6.28;
      P.rad(
        leaf(2.6, 0.1, 0.12, R(1, 2.2), 12, 0),
        '#6abf4e',
        a,
        R(1.3, 1.5),
        0.03,
        R(0.8, 1.05),
        0.1,
      );
    }
  },
  hornwort: (P: any): void => {
    for (let s: number = 0; s < 3; s++) {
      const x: number = R(-0.25, 0.25),
        z: number = R(-0.25, 0.25),
        h: number = R(1.6, 2.3),
        tilt: number = R(-0.15, 0.15);
      P.add(unit.cyl(), '#3f8a34', M(x, 0, z, tilt, 0, 0, 0.02, h, 0.02));
      for (let y: number = 0.15; y < h; y += 0.17) {
        for (let k: number = 0; k < 8; k++) {
          const a: number = (k / 8) * 6.28 + y;
          P.add(
            unit.cyl(),
            '#4aa33a',
            M(
              x + Math.cos(a) * 0.02,
              y,
              z + Math.sin(a) * 0.02,
              Math.PI / 2 - 0.6,
              a,
              0,
              0.008,
              0.22,
              0.008,
            ),
          );
        }
      }
    }
  },
  frogbit: (P: any): void => {
    for (let i: number = 0; i < 6; i++) {
      const a: number = (i / 6) * 6.28;
      P.add(
        unit.disc(),
        '#7fcf5a',
        M(Math.cos(a) * 0.28, 0.0, Math.sin(a) * 0.28, 0.08, 0, 0, 0.3, 1, 0.26),
      );
    }
    for (let i: number = 0; i < 9; i++) {
      P.add(
        unit.cyl(),
        '#d9d2b8',
        M(
          R(-0.25, 0.25),
          -0.02,
          R(-0.25, 0.25),
          Math.PI,
          0,
          R(-0.2, 0.2),
          0.012,
          R(0.6, 1.2),
          0.012,
        ),
      );
    }
  },
  moss: (P: any): void => {
    for (let i: number = 0; i < 40; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.45;
      P.add(
        leaf(0.22, 0.05, 0.4, 0, 4),
        i % 2 ? '#2e7a2a' : '#3f9a35',
        M(
          Math.cos(a) * r,
          0.05 + stage.rng() * 0.1,
          Math.sin(a) * r,
          -(Math.PI / 2 - R(0.4, 1.4)),
          a,
          0,
        ),
      );
    }
    P.add(unit.sph(), '#2a5a24', M(0, 0, 0, 0, 0, 0, 0.45, 0.18, 0.45));
  },
  hairgrass: (P: any): void => {
    for (let i: number = 0; i < 45; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.3;
      P.add(
        leaf(R(0.5, 0.75), 0.025, R(0.2, 0.6), 0, 5, 0),
        '#6fcf4a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, -(Math.PI / 2 - R(1.1, 1.5)), a, 0),
      );
    }
  },
  crypt: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28 + R(-0.2, 0.2);
      P.rad(
        leaf(1.0, 0.3, 0.45, R(0.4, 1.2), 8),
        i % 2 ? '#7a5a2a' : '#5a7a2a',
        a,
        R(0.6, 1.1),
        0.05,
        1,
        0.05,
      );
    }
  },
  duckweed: (P: any): void => {
    for (let i: number = 0; i < 14; i++) {
      P.add(
        unit.disc(),
        i % 3 ? '#8fdc4a' : '#a8e860',
        M(R(-0.45, 0.45), 0, R(-0.45, 0.45), 0, 0, 0, 0.09, 1, 0.08),
      );
    }
  },
  rotala: (P: any): void => {
    for (let s: number = 0; s < 4; s++) {
      const x: number = R(-0.2, 0.2),
        z: number = R(-0.2, 0.2),
        h: number = R(1.4, 1.9);
      P.add(unit.cyl(), '#8a5a3a', M(x, 0, z, 0, 0, 0, 0.018, h, 0.018));
      for (let y: number = 0.1; y < h; y += 0.14) {
        const t: number = y / h;
        const c: string = t > 0.7 ? '#d05a4a' : t > 0.4 ? '#9a8a3a' : '#5a9a3a';
        for (let k: number = 0; k < 2; k++) {
          const a: number = k * Math.PI + y * 3;
          P.add(leaf(0.22, 0.09, 0.1, 0, 4), c, M(x, y, z, -(Math.PI / 2 - 0.5), a, 0));
        }
      }
    }
  },
};
// generic archetypes
const stemPlant = (
  P: any,
  { stems = 4, h = 1.6, ll = 0.2, lw = 0.1, c = '#4a9a3a', top = null, gap = 0.14, disc = false }: any,
): void => {
  for (let s: number = 0; s < stems; s++) {
    const x: number = R(-0.2, 0.2),
      z: number = R(-0.2, 0.2),
      hh: number = h * R(0.85, 1.1);
    P.add(unit.cyl(), '#6a8a4a', M(x, 0, z, R(-0.08, 0.08), 0, R(-0.08, 0.08), 0.018, hh, 0.018));
    for (let y: number = 0.1; y < hh; y += gap) {
      const t: number = y / hh;
      const cc: any = top && t > 0.65 ? top : c;
      for (let k: number = 0; k < 2; k++) {
        const a: number = k * Math.PI + y * 3;
        if (disc)
          P.add(
            unit.disc(),
            cc,
            M(
              x + Math.cos(a) * ll * 0.5,
              y,
              z + Math.sin(a) * ll * 0.5,
              0.3,
              a,
              0,
              ll * 0.5,
              1,
              ll * 0.5,
            ),
          );
        else P.add(leaf(ll, lw, 0.15, 0, 4), cc, M(x, y, z, -(Math.PI / 2 - 0.5), a, 0));
      }
    }
  }
};
const whorlPlant = (
  P: any,
  { stems = 3, h = 1.8, needle = 0.22, n = 8, c = '#4aa33a', top = null, gap = 0.17 }: any,
): void => {
  for (let s: number = 0; s < stems; s++) {
    const x: number = R(-0.25, 0.25),
      z: number = R(-0.25, 0.25),
      hh: number = h * R(0.85, 1.15);
    P.add(unit.cyl(), '#3f8a34', M(x, 0, z, R(-0.12, 0.12), 0, 0, 0.02, hh, 0.02));
    for (let y: number = 0.15; y < hh; y += gap) {
      const cc: any = top && y / hh > 0.7 ? top : c;
      for (let k: number = 0; k < n; k++) {
        const a: number = (k / n) * 6.28 + y;
        P.add(
          unit.cyl(),
          cc,
          M(
            x + Math.cos(a) * 0.02,
            y,
            z + Math.sin(a) * 0.02,
            Math.PI / 2 - 0.6,
            a,
            0,
            0.008,
            needle,
            0.008,
          ),
        );
      }
    }
  }
};
const floater = (
  P: any,
  {
    n = 6,
    r = 0.3,
    c = '#7fcf5a',
    roots = 9,
    rootC = '#d9d2b8',
    rootLen = [0.6, 1.2],
    cup = 0,
    frond = false,
  }: any,
): void => {
  for (let i: number = 0; i < n; i++) {
    const a: number = (i / n) * 6.28;
    if (frond)
      P.add(
        leaf(0.45, 0.28, -0.1, 0.4, 6),
        c,
        M(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12, -(Math.PI / 2 - 0.1), -a + Math.PI / 2, 0),
      );
    else
      P.add(
        unit.disc(),
        c,
        M(Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95, cup, 0, 0, r, 1, r * 0.9),
      );
  }
  for (let i: number = 0; i < roots; i++) {
    P.add(
      unit.cyl(),
      rootC,
      M(
        R(-0.25, 0.25),
        -0.02,
        R(-0.25, 0.25),
        Math.PI,
        0,
        R(-0.2, 0.2),
        0.012,
        R(rootLen[0], rootLen[1]),
        0.012,
      ),
    );
  }
};
const carpet = (
  P: any,
  { n = 45, len = [0.5, 0.75], w = 0.025, c = '#6fcf4a', spread = 0.3, disc = false }: any,
): void => {
  for (let i: number = 0; i < n; i++) {
    const a: number = stage.rng() * 6.28,
      r: number = stage.rng() * spread;
    if (disc)
      P.add(
        unit.disc(),
        c,
        M(
          Math.cos(a) * r,
          0.05 + stage.rng() * 0.08,
          Math.sin(a) * r,
          R(-0.3, 0.3),
          0,
          R(-0.3, 0.3),
          0.06,
          1,
          0.06,
        ),
      );
    else
      P.add(
        leaf(R(len[0], len[1]), w, R(0.2, 0.6), 0, 5, 0),
        c,
        M(Math.cos(a) * r, 0, Math.sin(a) * r, -(Math.PI / 2 - R(1.1, 1.5)), a, 0),
      );
  }
};
Object.assign(AQPLANT, {
  wisteria: (P: any): void => stemPlant(P, { stems: 4, h: 1.8, ll: 0.3, lw: 0.14, c: '#5aa83a' }),
  bacopa: (P: any): void =>
    stemPlant(P, { stems: 5, h: 1.4, ll: 0.15, lw: 0.12, c: '#4a9a3a', disc: true, gap: 0.12 }),
  ludwigia: (P: any): void => stemPlant(P, { stems: 4, h: 1.6, ll: 0.2, lw: 0.1, c: '#4a8a3a', top: '#c0503a' }),
  limnophila: (P: any): void => whorlPlant(P, { stems: 3, h: 1.8, needle: 0.2, n: 10, c: '#6ac04a' }),
  cabomba: (P: any): void => whorlPlant(P, { stems: 3, h: 1.7, needle: 0.16, n: 12, c: '#4a9a5a' }),
  elodea: (P: any): void => whorlPlant(P, { stems: 4, h: 1.9, needle: 0.12, n: 6, c: '#3a8a3a', gap: 0.1 }),
  pogostemon: (P: any): void =>
    whorlPlant(P, { stems: 3, h: 1.6, needle: 0.3, n: 10, c: '#7ac85a', top: '#d08a9a' }),
  ar: (P: any): void => stemPlant(P, { stems: 4, h: 1.3, ll: 0.22, lw: 0.1, c: '#b03a4a', top: '#d04a5a' }),
  pennywort: (P: any): void =>
    stemPlant(P, { stems: 3, h: 1.5, ll: 0.2, lw: 0.2, c: '#5aa83a', disc: true, gap: 0.18 }),
  watersprite: (P: any): void => floater(P, { n: 7, c: '#6fcf4a', frond: true, roots: 6, rootLen: [0.4, 0.9] }),
  waterlettuce: (P: any): void => {
    for (let i: number = 0; i < 8; i++) {
      const a: number = (i / 8) * 6.28;
      P.add(
        leaf(0.35, 0.26, -0.45, 0, 6, 0.3),
        '#9fd45a',
        M(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08, -(Math.PI / 2 - 0.5), -a + Math.PI / 2, 0),
      );
    }
    for (let i: number = 0; i < 10; i++)
      P.add(
        unit.cyl(),
        '#cfc6a8',
        M(
          R(-0.15, 0.15),
          -0.02,
          R(-0.15, 0.15),
          Math.PI,
          0,
          R(-0.2, 0.2),
          0.014,
          R(0.8, 1.5),
          0.014,
        ),
      );
  },
  salvinia: (P: any): void => floater(P, { n: 14, r: 0.1, c: '#6a9a3a', roots: 5, rootLen: [0.2, 0.4] }),
  rrf: (P: any): void =>
    floater(P, { n: 8, r: 0.12, c: '#8a5a4a', roots: 6, rootC: '#c04a3a', rootLen: [0.3, 0.7] }),
  dwarfsag: (P: any): void => carpet(P, { n: 16, len: [0.5, 0.8], w: 0.06, c: '#5aa83a', spread: 0.35 }),
  montecarlo: (P: any): void => carpet(P, { n: 40, c: '#6fcf4a', disc: true, spread: 0.45 }),
  staurogyne: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = stage.rng() * 6.28,
        r: number = stage.rng() * 0.3;
      P.add(
        unit.cyl(),
        '#4a8a3a',
        M(Math.cos(a) * r, 0, Math.sin(a) * r, R(-0.3, 0.3), a, 0, 0.015, 0.35, 0.015),
      );
      for (let y: number = 0.08; y < 0.35; y += 0.09)
        for (let k: number = 0; k < 2; k++)
          P.add(
            leaf(0.18, 0.08, 0.1, 0, 4),
            '#3f8f3a',
            M(Math.cos(a) * r, y, Math.sin(a) * r, -(Math.PI / 2 - 0.4), k * Math.PI + y * 5, 0),
          );
    }
  },
  buce: (P: any): void => {
    for (let i: number = 0; i < 8; i++) {
      const a: number = (i / 8) * 6.28 + R(-0.3, 0.3);
      P.rad(
        leaf(0.35, 0.16, 0.2, R(-0.3, 0.3), 6),
        i % 2 ? '#1a4a3a' : '#2a5a4a',
        a,
        R(0.4, 1.0),
        0.03,
        1,
        0.03,
      );
    }
    P.add(unit.cyl(), '#5a4a30', M(0, 0, 0, Math.PI / 2, 0, 0, 0.04, 0.3, 0.04));
  },
  xmasmoss: (P: any): any => AQPLANT.moss(P),
  marimo: (P: any): void => {
    P.add(unit.sph(), '#2a6a2a', M(0, 0.3, 0, 0, 0, 0, 0.34, 0.3, 0.34));
    for (let i: number = 0; i < 30; i++) {
      const a: number = stage.rng() * 6.28,
        b: number = stage.rng() * 3.14;
      P.add(
        unit.cyl(),
        '#3a8a3a',
        M(
          Math.sin(b) * Math.cos(a) * 0.3,
          0.3 + Math.cos(b) * 0.27,
          Math.sin(b) * Math.sin(a) * 0.3,
          b - Math.PI / 2 + R(-0.3, 0.3),
          -a,
          0,
          0.01,
          0.06,
          0.01,
        ),
      );
    }
  },
  tigerlotus: (P: any): void => {
    for (let i: number = 0; i < 7; i++) {
      const a: number = (i / 7) * 6.28 + R(-0.2, 0.2);
      P.rad(
        leaf(0.9, 0.62, 0.2, 0, 7, 0.2),
        i % 2 ? '#8a3a3a' : '#a04a3a',
        a,
        R(0.5, 1.0),
        0.05,
        R(0.8, 1.05),
        0.05,
      );
    }
    P.add(unit.sph(), '#5a3a2a', M(0, 0.05, 0, 0, 0, 0, 0.12, 0.1, 0.12));
  },
  banana: (P: any): void => {
    for (let i: number = 0; i < 5; i++) {
      const a: number = (i / 5) * 6.28;
      P.rad(leaf(0.7, 0.4, 0.25, 0, 6), '#4a8a3a', a, R(0.8, 1.2), 0.04, 1, 0.05);
    }
    for (let i: number = 0; i < 4; i++) {
      const a: number = (i / 4) * 6.28;
      P.add(
        unit.cyl(),
        '#d8d0a0',
        M(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08, 0.3, a, 0, 0.04, 0.22, 0.04),
      );
    }
  },
});
export function buildStand(id: string, variant: any): any {
  const key: string = 'AP' + id + variant;
  if (GEO[key]) return GEO[key];
  const parts: any[] = [];
  const P: any = {
    add: (geo: any, color: any, m: any): number => parts.push({ geo, color, m }),
    rad: (geo: any, color: any, a: number, e: number, r0: number, sc: any, y0: any): number =>
      parts.push({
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
  };
  (AQPLANT[id] || AQPLANT.anubias)(P);
  return (GEO[key] = merge(parts));
}
