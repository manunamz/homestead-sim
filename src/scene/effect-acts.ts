import { ANIMAL_LOOK } from './animal-looks';
import {
  arriving,
  burst,
  callout,
  ease,
  face,
  grab,
  hold,
  leaving,
  letGo,
  lieDown,
  meshesOf,
  newEvents,
  stride,
} from './effects';
import { quad } from './quadruped';
import { R, V3, fish, plantMeshes, stage } from './stage';
import { PA } from '../sim/lookup';
import { ptag } from '../sim/pasture-rules';
import { clamp } from '../sim/util';

// pasture
function fxPred(e: any, i: any): void {
  const { sp, c } = e.fx,
    vic: any[] = leaving(sp, i, 3).filter(grab);
  if (!vic.length) return callout(e);
  const v0: any = vic[0],
    vp: any = v0.position.clone(),
    poultry: boolean = ptag(PA[sp], 'poultry');
  vic.forEach(m => (m.visible = true));
  if (poultry && c === 0 && stage.hawk && grab(stage.hawk)) {
    stage.hawk.visible = true;
    const start: any = vp.clone().add(V3(-7, 9, -4)),
      low: any = vp.clone().setY(0.45),
      exit: any = vp.clone().add(V3(9, 9, 5));
    callout(e, stage.hawk, 0.6);
    hold(2600);
    stage.FX.push({
      f: 0,
      dur: 230,
      keep: [stage.hawk, ...vic],
      step(f: number, x: any): void {
        if (f <= 75) {
          const k: number = ease(f / 75);
          stage.hawk.position.lerpVectors(start, low, k);
          face(stage.hawk, low.x - start.x, low.z - start.z);
          stage.hawk.rotation.z = -0.7 * k;
          vic.forEach((m, j) => {
            m.position.x = m.userData.fxSave.p.x + Math.sin(f * 0.5 + j) * 0.04 * k;
          });
        } else {
          if (!x.hit) {
            x.hit = true;
            burst(low, 30, '#f4efe6', { spread: 1.4, up: 0.7, g: -0.0012, life: 110, size: 0.09 });
          }
          const k: number = ease((f - 75) / 155);
          stage.hawk.position.lerpVectors(low, exit, k);
          face(stage.hawk, exit.x - low.x, exit.z - low.z);
          stage.hawk.rotation.z = 0.3;
          v0.position.copy(stage.hawk.position).add(V3(0, -0.3, 0));
          v0.rotation.x = 0.5;
          vic.slice(1).forEach(m => lieDown(m, ease((f - 75) / 30)));
        }
      },
      end(): void {
        letGo(stage.hawk);
        stage.hawk.visible = false;
        vic.forEach(m => letGo(m, true));
      },
    });
    return;
  }
  const fig: any = stage.predatorFigs[c];
  if (!fig || !grab(fig)) {
    vic.forEach(m => letGo(m));
    fxDie(e, i);
    return;
  }
  fig.visible = true;
  const side: number = vp.x >= 0 ? 1 : -1,
    start: any = V3(side * (stage.paddock.w / 2 + 6), 0, vp.z + R(-2, 2)),
    exit: any = V3(side * (stage.paddock.w / 2 + 10), 0, vp.z + R(-3, 3)),
    fl: any = V3(vp.x - start.x, 0, vp.z - start.z).normalize();
  const ud: any = fig.userData;
  callout(e, fig, 1.1);
  hold(3000);
  stage.FX.push({
    f: 0,
    dur: 280,
    keep: [fig, ...vic],
    step(f: number, x: any): void {
      if (f <= 90) {
        const k: number = ease(f / 90);
        vic.forEach((m, j) => {
          const s: any = m.userData.fxSave.p,
            run: number = ease(f / 70) * (1.4 + j * 0.5);
          m.position.set(s.x + fl.x * run, s.y, s.z + fl.z * run);
          face(m, fl.x, fl.z);
          stride(m, f * 0.55, 0.5);
        });
        const tgt: any = v0.position,
          prev: any = fig.position.clone();
        fig.position.lerpVectors(start, tgt, k);
        face(fig, fig.position.x - prev.x + 1e-6 * side * -1, fig.position.z - prev.z);
        stride(fig, f * 0.5, 0.6);
        x.at = fig.position.clone();
      } else if (f <= 130) {
        if (!x.hit) {
          x.hit = true;
          burst(
            v0.position.clone().setY(0.45),
            poultry ? 30 : 18,
            poultry ? '#f4efe6' : '#a8906a',
            { spread: 1.2, up: 0.6, life: 90, size: poultry ? 0.09 : 0.14 },
          );
        }
        vic.forEach((m, j) => lieDown(m, ease((f - 90) / 18), j % 2 ? -1 : 1));
        stride(fig, 0, 0);
        fig.rotation.z = Math.sin(f * 0.9) * 0.07;
        if (ud.head) ud.head.rotation.z = -(ud.neckAng || 0.5) * 0.9;
      } else {
        const k: number = ease((f - 130) / 150),
          from: any = x.at || start;
        fig.rotation.z = 0;
        fig.position.lerpVectors(from, exit, k);
        face(fig, exit.x - from.x, exit.z - from.z);
        stride(fig, f * 0.45, 0.5);
        if (ud.head) ud.head.rotation.z = -0.1;
        const fw: any = V3(Math.cos(fig.rotation.y), 0, -Math.sin(fig.rotation.y));
        v0.position.copy(fig.position).addScaledVector(fw, 0.55);
        v0.position.y = 0.1;
        vic.slice(1).forEach(m => {
          m.position.y = m.userData.fxSave.p.y + 0.12 * m.scale.y - ease((f - 200) / 80) * 0.4;
        });
      }
    },
    end(): void {
      letGo(fig);
      fig.visible = false;
      vic.forEach(m => letGo(m, true));
    },
  });
}
function fxDie(e: any, i: any): void {
  const vic: any[] = leaving(e.fx.sp, i, 3).filter(grab);
  if (!vic.length) return callout(e);
  vic.forEach(m => (m.visible = true));
  callout(e, vic[0], stage.mode === 'garden' ? 0.7 : stage.mode === 'aquarium' ? 0.5 : 1.0);
  hold(stage.mode === 'aquarium' ? 900 : 1500);
  if (stage.mode === 'aquarium') {
    const top: number = stage.tank.h * 0.85;
    stage.FX.push({
      f: 0,
      dur: 240,
      keep: vic,
      step(f: number): void {
        vic.forEach(m => {
          const s: any = m.userData.fxSave;
          m.rotation.x = Math.PI * ease(f / 45);
          m.rotation.z = 0;
          m.position.y = s.p.y + (top - s.p.y) * ease((f - 30) / 170);
          m.scale.copy(s.s).multiplyScalar(1 - ease((f - 200) / 40));
        });
      },
      end(): void {
        vic.forEach(m => letGo(m, true));
      },
    });
    return;
  }
  if (stage.mode === 'garden') {
    stage.FX.push({
      f: 0,
      dur: 170,
      keep: vic,
      step(f: number): void {
        vic.forEach(m => {
          const s: any = m.userData.fxSave;
          m.rotation.z = 0.9 * ease(f / 80);
          m.scale
            .set(s.s.x, s.s.y * (1 - 0.65 * ease(f / 80)), s.s.z)
            .multiplyScalar(1 - ease((f - 110) / 60));
        });
      },
      end(): void {
        vic.forEach(m => letGo(m, true));
      },
    });
    return;
  }
  const bloat: boolean = e.fx.how === 'bloat';
  stage.FX.push({
    f: 0,
    dur: 220,
    keep: vic,
    step(f: number): void {
      vic.forEach((m, j) => {
        const s: any = m.userData.fxSave;
        if (bloat)
          m.scale.set(s.s.x, s.s.y * (1 + 0.25 * ease(f / 40)), s.s.z * (1 + 0.3 * ease(f / 40)));
        lieDown(m, ease((f - (bloat ? 40 : 10)) / 40), j % 2 ? -1 : 1);
        if (f > 160) {
          m.position.y -= 0.3 * ease((f - 160) / 60);
          if (!bloat) m.scale.copy(s.s).multiplyScalar(1 - ease((f - 160) / 60));
        }
      });
    },
    end(): void {
      vic.forEach(m => letGo(m, true));
    },
  });
}
function fxLeave(e: any, i: any, how: string): void {
  const vic: any[] = leaving(e.fx.sp, i, 6).filter(grab);
  if (!vic.length) return callout(e);
  vic.forEach(m => (m.visible = true));
  const sold: boolean = how === 'sold';
  const dest: any = sold ? V3(stage.paddock.w / 2 + 5, 0, stage.paddock.d / 2 + 3) : null;
  callout(e, vic[0], 1.0);
  hold(1500);
  if (sold)
    burst(vic[0].position.clone().setY(1.0), 18, '#f2c14e', {
      spread: 0.8,
      up: 0.6,
      g: -0.0015,
      life: 90,
      size: 0.1,
    });
  stage.FX.push({
    f: 0,
    dur: 260,
    keep: vic,
    step(f: number): void {
      vic.forEach((m, j) => {
        const s: any = m.userData.fxSave.p,
          d: any = dest
                  ? V3(dest.x + j * 0.6, 0, dest.z - j * 0.4).sub(s)
                  : V3(s.x, 0, s.z).normalize().multiplyScalar(14);
        const k: number = ease(Math.max(0, f - j * 12) / (sold ? 220 : 170));
        m.position.set(s.x + d.x * k, s.y, s.z + d.z * k);
        face(m, d.x, d.z);
        stride(m, f * (sold ? 0.3 : 0.6), sold ? 0.35 : 0.55);
        m.scale.copy(m.userData.fxSave.s).multiplyScalar(1 - ease((f - 220) / 40));
      });
    },
    end(): void {
      vic.forEach(m => letGo(m, true));
    },
  });
}
function fxBirth(e: any, i: any): void {
  const kids: any[] = arriving(e.fx.sp, i, 6).filter(grab);
  const mums: any[] = meshesOf(e.fx.sp).filter(m => m.visible && !m.userData.young && !m.userData.fxLock);
  kids.forEach((m, j) => {
    if (stage.mode === 'pasture' && mums.length) {
      const mum: any = mums[j % mums.length];
      m.position.set(mum.position.x + R(-0.5, 0.5), m.position.y, mum.position.z + R(-0.5, 0.5));
      m.userData.fxSave.p.copy(m.position);
    }
  });
  const at: any = kids[0] || mums[0];
  callout(e, at, stage.mode === 'aquarium' ? 0.5 : 0.9);
  if (!kids.length) return;
  hold(900);
  kids.forEach(m =>
    burst(
      m.position.clone().setY(m.position.y + (stage.mode === 'aquarium' ? 0.2 : 0.5)),
      8,
      stage.mode === 'aquarium' ? '#d8f0ff' : '#ffb3c7',
      {
        spread: 0.4,
        up: 0.5,
        g: stage.mode === 'aquarium' ? 0.0006 : -0.0008,
        life: 80,
        size: 0.08,
      },
    ),
  );
  stage.FX.push({
    f: 0,
    dur: 110,
    step(f: number): void {
      kids.forEach(m => {
        const s: any = m.userData.fxSave;
        if (!s) return;
        m.scale.copy(s.s).multiplyScalar(0.25 + 0.75 * ease(f / 100));
        if (stage.mode === 'pasture')
          m.position.y = s.p.y + Math.abs(Math.sin(f * 0.25)) * 0.12 * (1 - f / 110);
      });
    },
    keep: kids,
    end(): void {
      kids.forEach(m => letGo(m, false, true));
    },
  });
}
function fxHunt(e: any): void {
  const cat: any = meshesOf('barncat').find(m => m.visible && !m.userData.fxLock);
  if (!cat || !stage.rats.length || !grab(cat)) return callout(e);
  const rat: any =
    stage.rats.find((r: any) => r.visible && !r.userData.fxLock) ||
    stage.rats.find((r: any) => !r.userData.fxLock);
  if (!rat || !grab(rat)) {
    letGo(cat, false, true);
    return callout(e);
  }
  const c0: any = cat.position.clone(),
    ud: any = cat.userData;
  let sp: any = stage.ratSpots[0],
    bd: number = 1e9;
  stage.ratSpots.forEach((q: any) => {
    if (q[1] < c0.z - 2.4) return;
    const d: number = Math.abs(Math.hypot(q[0] - c0.x, q[1] - c0.z) - 2.2);
    if (d < bd) {
      bd = d;
      sp = q;
    }
  });
  const r0: any = V3(sp[0], 0, sp[1] + 0.25),
    dir: any = r0.clone().sub(c0).setY(0);
  if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
  dir.normalize();
  const crouch: any = r0.clone().addScaledVector(dir, -1.15),
    flee: any = r0.clone().addScaledVector(dir, 0.5),
    land: any = flee.clone().addScaledVector(dir, -0.42),
    out: any = land.clone().add(V3(0.9, 0, 1.3));
  out.y = 0;
  rat.visible = true;
  callout(e, cat, 0.9);
  hold(2600);
  stage.FX.push({
    f: 0,
    dur: 230,
    keep: [cat, rat],
    step(f: number, x: any): void {
      const body: any = ud.fxSave.p.y;
      if (f <= 80) {
        const k: number = ease(f / 80);
        cat.position.lerpVectors(c0, crouch, k);
        face(cat, dir.x, dir.z);
        stride(cat, f * 0.28, 0.3);
        cat.position.y = body - 0.05 * k;
        if (ud.head) ud.head.rotation.z = -0.35 * k;
        rat.position.copy(r0);
        face(rat, dir.x, dir.z);
        rat.rotation.z = Math.sin(f * 0.6) * 0.04;
      } else if (f <= 105) {
        stride(cat, 0, 0);
        cat.position.copy(crouch);
        cat.position.y = body - 0.05;
        cat.rotation.x = 0;
        face(cat, dir.x, dir.z);
        cat.rotation.y += Math.sin(f * 0.9) * 0.06;
        rat.position.copy(r0);
      } else if (f <= 135) {
        const k: number = (f - 105) / 30;
        rat.position.lerpVectors(r0, flee, ease(k));
        cat.position.lerpVectors(crouch, land, k);
        cat.position.y = body + Math.sin(k * Math.PI) * 0.45;
        face(cat, dir.x, dir.z);
        cat.rotation.z = 0.35 * Math.cos(k * Math.PI);
        (ud.legs || []).forEach((l: any, j: number) => {
          l.rotation.z = (j < 2 ? 0.9 : -0.7) * Math.sin(k * Math.PI);
        });
      } else {
        if (!x.hit) {
          x.hit = true;
          burst(flee.clone().setY(0.1), 10, '#b09a78', {
            spread: 0.6,
            up: 0.35,
            life: 60,
            size: 0.07,
          });
        }
        const k: number = ease((f - 150) / 75);
        cat.rotation.z = 0;
        cat.position.lerpVectors(land, out, k);
        cat.position.y = body;
        if (k > 0) {
          face(cat, out.x - land.x, out.z - land.z);
          stride(cat, f * 0.32, 0.38);
        } else face(cat, dir.x, dir.z);
        if (ud.head) ud.head.rotation.z = k > 0 ? 0.05 : -0.6;
        const a: any = cat.rotation.y,
          fw: any = V3(Math.cos(a), 0, -Math.sin(a)),
          s: any = cat.scale.x;
        rat.position.copy(cat.position).addScaledVector(fw, 0.44 * s);
        rat.position.y = k > 0 ? 0.22 * s : 0.03;
        rat.rotation.set(k > 0 ? 1.2 : 1.5, a + Math.PI / 2, 0);
        rat.scale.copy(rat.userData.fxSave.s);
      }
    },
    end(): void {
      const a: any = cat.position.clone().setY(ud.fxSave.p.y);
      letGo(cat, false, true);
      cat.position.copy(a);
      ud.state = 'alert';
      ud.timer = 200;
      letGo(rat, true);
    },
  });
}
function fxRats(e: any): void {
  const g: any = stage.rats.filter((r: any) => !r.userData.fxLock)
                           .slice(0, clamp(e.fx.n || 5, 4, 9))
                           .filter(grab);
  if (!g.length) return callout(e);
  const last: any = stage.ratSpots[stage.ratSpots.length - 1],
    first: any = stage.ratSpots[Math.min(1, stage.ratSpots.length - 1)];
  const A: any = V3(first[0], 0, first[1]),
    Bp: any = V3(last[0], 0, last[1]);
  callout(e, g[0], 0.7);
  hold(2000);
  const pts: any = g.map((r: any, j: number) => ({
    a: A.clone().add(V3(R(-0.9, 0.9), 0, R(-0.1, 0.5))),
    b: Bp.clone().add(V3(R(-0.6, 0.6), 0, R(-0.1, 0.6))),
    d: j * 7,
  }));
  stage.FX.push({
    f: 0,
    dur: 210,
    keep: g,
    step(f: number): void {
      g.forEach((r: any, j: number) => {
        const p: any = pts[j],
          k: number = clamp((f - p.d) / 70, 0, 1),
          back: number = ease((f - 160) / 45);
        r.position.lerpVectors(p.a, p.b, k);
        r.position.y = k > 0 && k < 1 ? Math.abs(Math.sin(f * 0.7 + j)) * 0.03 : 0;
        if (k < 1) face(r, p.b.x - p.a.x, p.b.z - p.a.z);
        else r.rotation.z = -0.12 + Math.sin(f * 0.5 + j) * 0.1;
        if (back > 0) {
          r.rotation.z = 0;
          r.position.lerpVectors(p.b, p.a, back);
          face(r, p.a.x - p.b.x, p.a.z - p.b.z);
        }
      });
    },
    end(): void {
      g.forEach((r: any) => {
        letGo(r, r.userData.i >= stage.ratN);
      });
    },
  });
}
function fxSmallKill(e: any, i: any, who: string): void {
  const vic: any[] = leaving(e.fx.sp, i, 2).filter(grab);
  if (!vic.length) return callout(e);
  vic.forEach(m => (m.visible = true));
  const v0: any = vic[0],
    vp: any = v0.position.clone();
  const hunters: any = (
    who === 'cat'
      ? meshesOf('barncat')
          .filter(m => m.visible && !m.userData.fxLock)
          .slice(0, 1)
      : stage.rats.filter((r: any) => !r.userData.fxLock).slice(0, 3)
  ).filter(grab);
  callout(e, v0, 0.7);
  hold(1700);
  const from: any = hunters.map((h: any, j: number) => {
    if (who === 'cat') return h.position.clone();
    const s: any = stage.ratSpots[j % stage.ratSpots.length];
    return V3(s[0], 0, s[1]);
  });
  stage.FX.push({
    f: 0,
    dur: 190,
    keep: [...vic, ...hunters],
    step(f: number, x: any): void {
      hunters.forEach((h: any, j: number) => {
        const a: number = j * 2.1,
          tgt: any = vp.clone()
                       .setY(from[j].y)
                       .add(V3(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32));
        if (f <= 70) {
          const k: number = ease(f / 70);
          h.position.lerpVectors(from[j], tgt, k);
          face(h, tgt.x - from[j].x, tgt.z - from[j].z);
          stride(h, f * 0.5, 0.45);
        } else if (f <= 120) {
          h.position.copy(tgt);
          face(h, vp.x - tgt.x, vp.z - tgt.z);
          h.rotation.z = Math.sin(f * 0.8 + j) * 0.12;
          stride(h, 0, 0);
        } else {
          const k: number = ease((f - 120) / 70);
          h.rotation.z = 0;
          h.position.lerpVectors(tgt, from[j], k);
          face(h, from[j].x - tgt.x, from[j].z - tgt.z);
          stride(h, f * 0.4, 0.4);
        }
      });
      if (f > 70 && !x.hit) {
        x.hit = true;
        burst(vp.clone().setY(0.2), 14, '#f4efe6', {
          spread: 0.8,
          up: 0.5,
          g: -0.0012,
          life: 90,
          size: 0.07,
        });
      }
      vic.forEach((m, j) => {
        const s: any = m.userData.fxSave;
        m.position.copy(s.p);
        if (f < 70) m.position.x += Math.sin(f * 0.8 + j) * 0.03;
        lieDown(m, ease((f - 70) / 15), j % 2 ? -1 : 1);
        m.scale.copy(s.s).multiplyScalar(1 - 0.95 * ease((f - 110) / 60));
      });
    },
    end(): void {
      vic.forEach(m => letGo(m, true));
      hunters.forEach((h: any) => letGo(h, h.userData.rat && h.userData.i >= stage.ratN));
    },
  });
}
// garden
function bedBounds(): any {
  let x0: number = 1e9,
    x1: number = -1e9,
    z0: number = 1e9,
    z1: number = -1e9,
    y: number = 0;
  plantMeshes.forEach(m => {
    x0 = Math.min(x0, m.position.x);
    x1 = Math.max(x1, m.position.x);
    z0 = Math.min(z0, m.position.z);
    z1 = Math.max(z1, m.position.z);
    y = m.position.y;
  });
  return { x0: x0 - 0.4, x1: x1 + 0.4, z0: z0 - 0.4, z1: z1 + 0.4, y };
}
function fxGrazer(e: any, i: any, kind: string): void {
  const deer: boolean = kind === 'deer';
  const vic: any[] = (
    deer
      ? meshesOf(e.fx.sp)
          .filter(m => m.visible)
          .slice(0, 3)
      : leaving(e.fx.sp, i, 3).concat(
          e.fx.force
            ? meshesOf(e.fx.sp)
                .filter(m => m.visible)
                .slice(0, 2)
            : [],
      )
  ).filter(grab);
  if (!vic.length) return callout(e);
  vic.forEach(m => (m.visible = true));
  const a: any = deer
                ? quad({
                  L: 1.25,
                  H: 0.5,
                  W: 0.3,
                  legH: 0.7,
                  legR: 0.03,
                  c: '#8a5a34',
                  c2: '#efe4d0',
                  legC: '#6a4426',
                  neckAng: 0.95,
                  neckL: 0.38,
                  neckR: 0.08,
                  headL: 0.28,
                  headH: 0.15,
                  headW: 0.13,
                  ears: [0.13, 0.06],
                  tail: { len: 0.12, c: '#f4ece0', r: 0.04 },
                  hoofC: '#2a1a10',
                  noseC: '#111111',
                })
                : ANIMAL_LOOK.rabbit();
  a.rotation.order = 'YXZ';
  a.scale.multiplyScalar(deer ? 6 : 4);
  a.traverse((m: any) => {
    if (m.isMesh) m.castShadow = !m.userData.keepMat;
  });
  stage.root.add(a);
  const B: any = bedBounds(),
    v0: any = vic[0].position.clone(),
    side: number = v0.z > (B.z0 + B.z1) / 2 ? 1 : -1,
    edge: number = side > 0 ? B.z1 : B.z0,
    start: any = V3(v0.x + R(-2, 2), 0, edge + side * 7),
    exit: any = V3(v0.x + R(-4, 4), 0, edge + side * 9),
    stand: any = deer ? V3(v0.x, 0, edge + side * 1.3) : V3(v0.x, B.y, v0.z + side * 0.75);
  callout(e, a, deer ? 2.9 : 1.2);
  hold(4200);
  const ud: any = a.userData;
  stage.FX.push({
    f: 0,
    dur: 300,
    keep: vic,
    step(f: number, x: any): void {
      if (f <= 90) {
        const k: number = ease(f / 90);
        a.position.lerpVectors(start, stand, k);
        a.position.y = deer ? 0 : stand.y * k + Math.abs(Math.sin(f * 0.35)) * 0.5 * (1 - k);
        face(a, stand.x - start.x, stand.z - start.z);
        stride(a, f * (deer ? 0.25 : 0.6), deer ? 0.4 : 0.6);
      } else if (f <= 200) {
        face(a, 0, -side);
        stride(a, 0, 0);
        if (ud.head)
          ud.head.rotation.z =
            -(ud.neckAng || 0.6) * 0.95 + Math.sin(f * (deer ? 0.15 : 0.6)) * 0.08;
        const k: number = ease((f - 95) / 100);
        vic.forEach(m => {
          const s: any = m.userData.fxSave.s;
          m.scale.copy(s).multiplyScalar(deer ? 1 - 0.4 * k : 1 - 0.95 * k);
        });
        if (Math.floor(f / 30) !== x.lb) {
          x.lb = Math.floor(f / 30);
          burst(v0.clone().setY(v0.y + 0.25), 5, '#6fae4a', {
            spread: 0.5,
            up: 0.4,
            life: 50,
            size: 0.06,
          });
        }
      } else {
        const k: number = ease((f - 200) / 100);
        if (ud.head) ud.head.rotation.z = 0;
        a.position.lerpVectors(stand, exit, k);
        a.position.y = deer ? 0 : stand.y * (1 - k) + Math.abs(Math.sin(f * 0.35)) * 0.5;
        face(a, exit.x - stand.x, exit.z - stand.z);
        stride(a, f * (deer ? 0.3 : 0.6), deer ? 0.45 : 0.6);
      }
    },
    end(): void {
      stage.root.remove(a);
      vic.forEach(m => letGo(m, !deer));
    },
  });
}
function fxPlants(e: any, kind: string): void {
  const vic: any[] = meshesOf(e.fx.sp).filter(m => m.visible)
                                      .slice(0, kind === 'harvest' ? 6 : 4)
                                      .filter(grab);
  if (!vic.length) return callout(e);
  callout(e, vic[0], 1.0);
  hold(kind === 'bolt' ? 900 : 700);
  if (kind === 'harvest')
    vic.forEach((m, j) =>
      setTimeout(() => {
        if (m.parent)
          burst(m.position.clone().setY(m.position.y + 0.4), 10, '#f2c14e', {
            spread: 0.5,
            up: 0.6,
            g: -0.001,
            life: 80,
            size: 0.07,
          });
      }, j * 120),
    );
  stage.FX.push({
    f: 0,
    dur: 120,
    keep: vic,
    step(f: number): void {
      vic.forEach(m => {
        const s: any = m.userData.fxSave.s;
        if (kind === 'bolt') m.scale.set(s.x * 0.85, s.y * (1 + 0.9 * ease(f / 60)), s.z * 0.85);
        else
          m.scale
            .copy(s)
            .multiplyScalar(
              1 + 0.12 * Math.sin((Math.min(f, 60) / 60) * Math.PI * 2) * (1 - f / 120),
            );
      });
    },
    end(): void {
      vic.forEach(m => letGo(m));
    },
  });
}
function fxFrost(e: any, i: any): void {
  const B: any = bedBounds();
  for (let k: number = 0; k < 4; k++)
    burst(V3(R(B.x0, B.x1), B.y + 0.6, R(B.z0, B.z1)), 24, '#dff1ff', {
      spread: 2.2,
      up: 0.1,
      g: -0.0008,
      life: 120,
      size: 0.07,
    });
  fxDie(e, i);
}
function fxStorm(): void {
  const base: any = stage.renderer.toneMappingExposure;
  stage.FX.push({
    f: 0,
    dur: 60,
    step(f: number): void {
      stage.renderer.toneMappingExposure =
        base * (f < 4 || (f > 14 && f < 18) ? 2.3 : f < 30 ? 1 + 0.3 * (1 - f / 30) : 1);
    },
    end(): void {
      stage.renderer.toneMappingExposure = base;
    },
  });
}
// aquarium
function fxEat(e: any, i: any): void {
  const prey: any[] = leaving(e.fx.sp, i, 1).filter(grab);
  const pred: any = meshesOf(e.fx.pred).find(m => m.visible && !m.userData.fxLock);
  if (!prey.length || !pred || !grab(pred)) {
    prey.forEach(m => letGo(m));
    return callout(e);
  }
  const py: any = prey[0];
  py.visible = true;
  const from: any = pred.position.clone();
  callout(e, pred, 0.5);
  hold(900);
  stage.FX.push({
    f: 0,
    dur: 70,
    keep: [py, pred],
    step(f: number, x: any): void {
      const tgt: any = py.position;
      if (f <= 32) {
        const k: number = ease(f / 32),
          prev: any = pred.position.clone();
        pred.position.lerpVectors(from, tgt, k);
        face(pred, pred.position.x - prev.x, pred.position.z - prev.z);
        py.rotation.y += Math.sin(f) * 0.2;
      } else {
        if (!x.hit) {
          x.hit = true;
          burst(tgt.clone(), 10, '#e8f6ff', {
            spread: 0.5,
            up: 0.4,
            g: 0.0008,
            life: 70,
            size: 0.06,
          });
        }
        py.scale.copy(py.userData.fxSave.s).multiplyScalar(1 - ease((f - 32) / 8));
      }
    },
    end(): void {
      letGo(py, true);
      letGo(pred, false, true);
    },
  });
}
function fxSchool(e: any, kind: string): void {
  callout(e);
  hold(kind === 'power' ? 1400 : 700);
  const lamp: any = stage.hood && stage.hood.userData.lamp;
  const top: number = stage.tank.h * 0.85;
  stage.FX.push({
    f: 0,
    dur: kind === 'power' ? 240 : 150,
    step(f: number): void {
      if (kind === 'power' && lamp) {
        lamp.intensity = f < 30 && f % 6 < 3 ? 1.4 : 0;
      }
      fish.forEach(m => {
        const u: any = m.userData;
        if (!m.visible || u.fxLock || !u.vel || u.kind === 'static') return;
        if (kind === 'gasp' && m.position.y < top - 0.25) u.vel.y += 0.0022;
        if ((kind === 'stress' || kind === 'ich') && Math.floor(f / 9) !== this.b9) {
          this.b9 = Math.floor(f / 9);
          u.vel.x += R(-0.05, 0.05);
          u.vel.z += R(-0.05, 0.05);
        }
      });
      if (kind === 'gasp' && Math.floor(f / 25) !== this.b25) {
        this.b25 = Math.floor(f / 25);
        const v: any[] = fish.filter(m => m.visible && !m.userData.fxLock);
        if (v.length) {
          const m: any = v[Math.floor(Math.random() * v.length)];
          burst(m.position.clone(), 6, '#e8f6ff', {
            spread: 0.3,
            up: 0.3,
            g: 0.0008,
            life: 60,
            size: 0.05,
          });
        }
      }
      if (kind === 'ich' && Math.floor(f / 20) !== this.b20) {
        this.b20 = Math.floor(f / 20);
        const v: any[] = fish.filter(m => m.visible);
        if (v.length) {
          const m: any = v[Math.floor(Math.random() * v.length)];
          burst(m.position.clone(), 8, '#ffffff', {
            spread: 0.15,
            up: 0.05,
            g: 0,
            life: 50,
            size: 0.04,
          });
        }
      }
    },
    hold(): void {
      if (kind === 'power' && lamp) lamp.intensity = 0;
    },
    end(): void {},
  });
}
export function spawnFx(e: any, i: number): void {
  const k: any = e.fx && e.fx.fx;
  try {
    if (!k) return callout(e);
    if (stage.mode === 'pasture') {
      if (k === 'pred') return fxPred(e, i);
      if (k === 'die') return fxDie(e, i);
      if (k === 'birth') return fxBirth(e, i);
      if (k === 'sold') return fxLeave(e, i, 'sold');
      if (k === 'escape') return fxLeave(e, i, 'escape');
      if (k === 'hunt') return fxHunt(e);
      if (k === 'rats') return fxRats(e);
      if (k === 'ratkill') return fxSmallKill(e, i, 'rats');
      if (k === 'catkill') return fxSmallKill(e, i, 'cat');
    }
    if (stage.mode === 'garden') {
      if (k === 'rabbit' || k === 'deer') return fxGrazer(e, i, k);
      if (k === 'wilt') return fxDie(e, i);
      if (k === 'frost') return fxFrost(e, i);
      if (k === 'bolt' || k === 'harvest') return fxPlants(e, k);
      if (k === 'storm') {
        fxStorm();
        return callout(e);
      }
    }
    if (stage.mode === 'aquarium') {
      if (k === 'eat') return fxEat(e, i);
      if (k === 'die') return fxDie(e, i);
      if (k === 'birth') return fxBirth(e, i);
      if (['power', 'gasp', 'stress', 'ich'].includes(k)) return fxSchool(e, k);
    }
    callout(e);
  } catch (err) {
    console.warn('event animation', err);
  }
}
export function fxTick(): void {
  newEvents().forEach(([e, i]) => spawnFx(e, i));
}
export function fxKeep(): void {
  stage.FX.forEach((x: any) => {
    (x.keep || []).forEach((m: any) => {
      m.visible = true;
    });
    if (x.keep && x.step) x.step(x.f, x);
    if (x.hold) x.hold();
  });
}
export function stepFx(): void {
  if (!stage.FX.length) return;
  const done: any[] = [],
    now: number = performance.now();
  stage.FX.forEach((x: any) => {
    if (x.t0 === undefined) x.t0 = now;
    x.f = (now - x.t0) * 0.06;
    if (x.step) x.step(x.f, x);
    if (x.f >= x.dur) done.push(x);
  });
  done.forEach(x => {
    stage.FX.splice(stage.FX.indexOf(x), 1);
    try {
      if (x.end) x.end();
    } catch (err) {
      console.warn('an effect could not be wound up', err);
    }
  });
}
