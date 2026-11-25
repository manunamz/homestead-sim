import * as THREE from 'three';

import { GEO, R, box, col, fish, plantMeshes, stage } from './stage';
import { canvasTex } from './texture';
import { GP, PA } from '../sim/lookup';
import { clamp } from '../sim/util';
import { el } from '../ui/dom';
import { SPEED_MULT } from '../ui/run';
import { state } from '../ui/state';

// NOTABLE EVENTS
// Engine events carry an fx tag. When playback reaches one, the scene acts it out (a predator runs
// in and carries one off, a hawk stoops, the dead lie down and sink away, births grow in, sold stock
// walks off, rabbits and deer nibble, fish gulp and float belly-up) and a callout names it. Playback
// holds briefly so the moment can be seen.
let callBox: any = null;
export const ease = (k: any): number => {
  k = clamp(k, 0, 1);
  return k * k * (3 - 2 * k);
};
export const face = (g: any, dx: number, dz: number): void => {
  if (Math.abs(dx) + Math.abs(dz) > 1e-5) g.rotation.y = Math.atan2(-dz, dx);
};
export const stride = (g: any, ph: number, amp: number): void => {
  (g.userData.legs || []).forEach((leg: any, i: number) => {
    leg.rotation.z = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * amp;
  });
};
const fxDot = (): any =>
  GEO.fxDot ||
  (GEO.fxDot = canvasTex(32, 32, (x: any, W: number, H: number) => {
    const gr: any = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, W, H);
  }));
export function grab(m: any): boolean {
  const u: any = m.userData;
  if (u.fxLock) return false;
  u.fxLock = true;
  u.fxSave = { p: m.position.clone(), r: m.rotation.clone(), s: m.scale.clone() };
  m.rotation.order = 'YXZ';
  return true;
}
export function letGo(m: any, gone?: any, keepPos?: any): void {
  const u: any = m.userData;
  if (!u.fxSave) return;
  if (!keepPos) m.position.copy(u.fxSave.p);
  m.rotation.copy(u.fxSave.r);
  m.scale.copy(u.fxSave.s);
  delete u.fxSave;
  u.fxLock = false;
  if (gone) m.visible = false;
}
export function burst(pos: any, n: number, color: string, o: any = {}): void {
  const spread: any = o.spread ?? 0.6,
    up: any = o.up ?? 0.5,
    grav: any = o.g ?? -0.0025,
    life: any = o.life ?? 70;
  const p: Float32Array<ArrayBuffer> = new Float32Array(n * 3),
    p0: any[] = [],
    v: any[] = [];
  for (let i: number = 0; i < n; i++) {
    p0.push([pos.x + R(-0.05, 0.05), pos.y, pos.z + R(-0.05, 0.05)]);
    p.set(p0[i], i * 3);
    v.push([R(-1, 1) * spread * 0.03, R(0.2, 1) * up * 0.06, R(-1, 1) * spread * 0.03]);
  }
  const geo: THREE.BufferGeometry = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: col(color),
      size: o.size ?? 0.12,
      map: fxDot(),
      transparent: true,
      depthWrite: false,
    }),
  );
  stage.root.add(pts);
  stage.FX.push({
    f: 0,
    dur: life,
    step(f: number): void {
      const a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute = geo.attributes.position,
        dr: number = (1 - Math.pow(0.97, f)) / 0.03;
      for (let i: number = 0; i < n; i++)
        a.setXYZ(
          i,
          p0[i][0] + v[i][0] * dr,
          p0[i][1] + v[i][1] * f + 0.5 * grav * f * f,
          p0[i][2] + v[i][2] * dr,
        );
      a.needsUpdate = true;
      pts.material.opacity = 1 - ease(f / life);
    },
    end(): void {
      stage.root.remove(pts);
      geo.dispose();
      pts.material.dispose();
    },
  });
}
const CALL_DOT: Record<string, any> = {
  death: 'critical',
  bad: 'serious',
  eaten: 'serious',
  warn: 'warn',
  good: 'good',
  birth: 'good',
  info: '',
};
export function callout(e: any, anchor?: any, lift?: any): void {
  if (!callBox) {
    callBox = el('div', { class: 'fx-calls' });
    box.append(callBox);
  }
  const txt: any = e.text.length > 72 ? e.text.slice(0, 70) + '…' : e.text;
  const d: any = el(
    'div',
    { class: 'fx-call' },
    el('i', { class: 'dot ' + (CALL_DOT[e.type] || '') }),
    txt,
  );
  callBox.append(d);
  const calls: any = stage.FX.filter((x: any) => x.call);
  calls.slice(0, Math.max(0, calls.length - 3)).forEach((x: any) => {
    x.t0 = -1e9;
  });
  const free: boolean = !anchor;
  stage.FX.push({
    call: true,
    f: 0,
    dur: 260,
    step(f: number): void {
      d.style.opacity = String(Math.min(1, f / 12, (260 - f) / 40));
      if (free) {
        const k: any = stage.FX.filter((x: any) => x.call && !x.anchor).indexOf(this);
        d.style.left = '50%';
        d.style.top = 12 + Math.max(0, k) * 30 + 'px';
        d.style.transform = 'translate(-50%,0)';
        return;
      }
      const p: any = anchor.isObject3D ? anchor.getWorldPosition(new THREE.Vector3()) : anchor.clone();
      p.y += lift || 0;
      const v: any = p.project(stage.camera);
      if (v.z > 1) {
        d.style.opacity = '0';
        return;
      }
      const W: any = box.clientWidth,
        H: any = box.clientHeight,
        k: any = stage.FX.filter((x: any) => x.call && x.anchor).indexOf(this);
      const hw: number = d.offsetWidth / 2 + 8;
      d.style.left = clamp(((v.x + 1) / 2) * W, hw, Math.max(hw, W - hw)) + 'px';
      d.style.top = clamp(((1 - v.y) / 2) * H - Math.max(0, k) * 30, 40, H - 30) + 'px';
    },
    anchor,
    end(): void {
      d.remove();
    },
  });
}
export function fxReset(): void {
  stage.FX.forEach((x: any) => {
    try {
      if (x.end) x.end();
    } catch (err) {
      console.warn('an effect could not be wound up', err);
    }
  });
  stage.FX = [];
  stage.holdUntil = 0;
  if (callBox) callBox.replaceChildren();
}
export function hold(ms: number): void {
  const k: number = Math.max(1, SPEED_MULT[state.speed] || 1);
  stage.holdUntil = Math.max(stage.holdUntil, performance.now() + ms / k);
}
const capFor = (id: any): number =>
  stage.mode === 'pasture'
    ? PA[id].au >= 1
      ? 8
      : PA[id].au >= 0.2
        ? 16
        : 20
    : stage.mode === 'aquarium'
      ? 24
      : GP[id].area >= 0.8
        ? 6
        : GP[id].area >= 0.3
          ? 10
          : 18;
const aliveAt = (id: any, i: number): any => {
  const S: any = state.result!.series,
    a: any = stage.mode === 'aquarium' ? S.pop[id] : S.alive[id];
  if (i < 0) return ((state.stock as any)[stage.mode] || {})[id] || (a ? a[0] : 0);
  return a ? a[Math.min(i, a.length - 1)] : 0;
};
export const meshesOf = (id: string): any[] =>
  (stage.mode === 'garden' ? plantMeshes : fish).filter(
    m => m.userData.id === id && !m.userData.isTufts,
  );
/* the meshes that leave (or arrive) between two steps, the same ones the count-based visibility hides (or shows) */
export function leaving(id: any, i: number, max: number): any[] {
  const c: number = capFor(id),
    o: number = Math.min(aliveAt(id, i - (stage.mode === 'aquarium' ? 7 : 1)), c),
    nw: number = Math.min(aliveAt(id, i), c);
  return meshesOf(id).filter(m => m.userData.i >= nw && m.userData.i < o)
                     .sort((a, b) => a.userData.i - b.userData.i)
                     .slice(0, max || 3);
}
export function arriving(id: any, i: number, max: number): any[] {
  const c: number = capFor(id),
    o: number = Math.min(aliveAt(id, i - (stage.mode === 'aquarium' ? 7 : 1)), c),
    nw: number = Math.min(aliveAt(id, i), c);
  return meshesOf(id).filter(m => m.userData.i >= o && m.userData.i < nw)
                     .slice(0, max || 6);
}
export const lieDown = (m: any, k: number, side?: any): void => {
  m.rotation.x = (side || 1) * 1.45 * k;
  m.position.y = (m.userData.fxSave ? m.userData.fxSave.p.y : 0) + 0.12 * m.scale.y * k;
};
let evRes: any = null;
export function newEvents(): any[] {
  const res: any = state.result,
    t: any = state.t;
  if (!res) {
    stage.evT = -1;
    return [];
  }
  if (res !== evRes) {
    evRes = res;
    fxReset();
    stage.evT = -1;
  }
  if (t < stage.evT) {
    fxReset();
    stage.evT = state.playing ? t - 1 : t;
  }
  if (!state.playing || t - stage.evT > 4 || t === stage.evT) {
    stage.evT = t === 0 ? -1 : t;
    return [];
  }
  const S: any = res.series,
    aq: boolean = res.mode === 'aquarium',
    out: any[] = [];
  for (let i: any = stage.evT + 1; i <= t; i++) {
    const key: any = aq ? S.day[i] : S.week[i];
    res.events.forEach((e: any) => {
      if ((aq ? e.day : e.week - 1) === key) out.push([e, i]);
    });
  }
  stage.evT = t;
  return out;
}
