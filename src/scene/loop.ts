import { stepFx } from './effect-acts';
import { animatePasture } from './pasture-motion';
import { renderPost } from './post';
import { R, UT, fish, plantMeshes, stage } from './stage';
import { clamp, has } from '../sim/util';
import { state } from '../ui/state';

export function render(): void {
  if (!stage.renderer) return;
  stage.camera.position.set(
    stage.target.x + stage.dist * Math.sin(stage.phi) * Math.cos(stage.theta),
    stage.target.y + stage.dist * Math.cos(stage.phi),
    stage.target.z + stage.dist * Math.sin(stage.phi) * Math.sin(stage.theta),
  );
  stage.camera.lookAt(stage.target);
  if (stage.post && stage.postOn) renderPost();
  else stage.renderer.render(stage.scene, stage.camera);
}
export function loop(): void {
  stage.raf = requestAnimationFrame(loop);
  stage.frame++;
  if (document.hidden) return;
  UT.value = stage.frame / 60;
  animate();
  stepFx();
  render();
}
function animate(): void {
  if (stage.mode === 'pasture') {
    animatePasture();
    return;
  }
  if (stage.mode === 'aquarium') {
    const hw: number = stage.tank.w / 2 - 0.7,
      hd: number = stage.tank.d / 2 - 0.6,
      top: number = stage.tank.h * 0.85;
    const bySp: Record<string, any> = {};
    fish.forEach(f => {
      if (f.visible) (bySp[f.userData.id] = bySp[f.userData.id] || []).push(f);
    });
    fish.forEach(f => {
      if (!f.visible || f.userData.fxLock) return;
      const u: any = f.userData,
        sp: any = u.sp,
        v: any = u.vel;
      const bottom: boolean =
          has(sp, 'bottom') || has(sp, 'shrimp') || has(sp, 'clawed') || sp.kind === 'other',
        snail: boolean = has(sp, 'snail');
      if (snail) {
        f.position.y += Math.sin(stage.frame * 0.01 + u.phase) * 0.002;
        f.position.z += Math.cos(stage.frame * 0.007 + u.phase) * 0.002;
        return;
      }
      const cruise: number = bottom
                            ? 0.012
                            : has(sp, 'active') || has(sp, 'nipper')
                            ? 0.05
                            : has(sp, 'slow')
                            ? 0.015
                            : 0.03;
      const BL: number = (u.baseScale || 0.4) * 1.9;
      // burst and coast: a kick every half second or so, then a glide under drag
      u.kick = (u.kick ?? R(0, 30)) - 1;
      if (u.kick <= 0) {
        u.kick = bottom ? R(40, 140) : has(sp, 'slow') ? R(50, 110) : R(18, 55);
        u.wander += R(-0.8, 0.8);
        const kk: number = cruise * R(0.8, 1.5) * (bottom ? 0.5 : 1);
        v.x += Math.cos(u.wander) * kk;
        v.z += Math.sin(u.wander) * kk;
        v.y += R(-0.25, 0.25) * kk;
        u.beat = 1;
      }
      v.multiplyScalar(0.965);
      // schooling against the six nearest of the same kind: separation under 0.8 body lengths, alignment and cohesion further out
      if (sp.school > 1 && !bottom) {
        const mates: any = bySp[u.id] || [];
        if (mates.length > 2) {
          const near: any = mates.filter((o: any) => o !== f)
                                 .map((o: any) => [o, o.position.distanceToSquared(f.position)])
                                 .sort((a: any, b: any) => a[1] - b[1])
                                 .slice(0, 6);
          let ax: number = 0,
            ay: number = 0,
            az: number = 0,
            cx: number = 0,
            cy: number = 0,
            cz: number = 0,
            n: number = 0;
          near.forEach(([o, d2]: any) => {
            const d: number = Math.sqrt(d2) / BL;
            if (d < 0.8) {
              v.x += (f.position.x - o.position.x) * 0.004;
              v.y += (f.position.y - o.position.y) * 0.004;
              v.z += (f.position.z - o.position.z) * 0.004;
            } else if (d < 6) {
              ax += o.userData.vel.x;
              ay += o.userData.vel.y;
              az += o.userData.vel.z;
              cx += o.position.x;
              cy += o.position.y;
              cz += o.position.z;
              n++;
            }
          });
          if (n) {
            v.x += (ax / n - v.x) * 0.03;
            v.y += (ay / n - v.y) * 0.03;
            v.z += (az / n - v.z) * 0.03;
            v.x += (cx / n - f.position.x) * 0.0012;
            v.y += (cy / n - f.position.y) * 0.0012;
            v.z += (cz / n - f.position.z) * 0.0012;
          }
        }
      }
      if (bottom) v.y += (0.5 - f.position.y) * 0.01;
      if (has(sp, 'surface')) v.y += (top - 0.25 - f.position.y) * 0.01;
      if (Math.abs(f.position.x) > hw) v.x -= Math.sign(f.position.x) * 0.006;
      if (Math.abs(f.position.z) > hd) v.z -= Math.sign(f.position.z) * 0.006;
      if (f.position.y > top) v.y -= 0.006;
      if (f.position.y < 0.45) v.y += 0.006;
      const len: any = v.length() || 1e-6;
      if (len > cruise * 2.2) v.multiplyScalar((cruise * 2.2) / len);
      f.position.add(v);
      let dy: number = 0;
      if (len > 0.0015) {
        const ty: number = Math.atan2(-v.z, v.x);
        dy = Math.atan2(Math.sin(ty - f.rotation.y), Math.cos(ty - f.rotation.y));
        f.rotation.y += dy * 0.12;
        f.rotation.z += (clamp(v.y * 8, -0.5, 0.5) - f.rotation.z) * 0.1;
      }
      f.rotation.x += (clamp(-dy * 1.2, -0.4, 0.4) - f.rotation.x) * 0.1; // bank into turns
      // tail-beat frequency follows speed (Bainbridge: f ≈ (4U/L+4)/3 Hz); phase accumulates so changes never jerk
      const U: number = (len * 60) / BL;
      const hz: number = clamp(((4 * U + 4) / 3) * (bottom ? 0.8 : 1), 1.2, 10);
      u.wph = (u.wph || 0) + (6.2832 * hz) / 60;
      u.beat = (u.beat || 0) * 0.93;
      const act: number = (has(sp, 'slow') ? 0.35 : 0.3) + 0.7 * u.beat;
      if (u.wave) {
        u.wave.ph.value = u.wph;
        u.wave.amp.value = act;
        u.wave.bend.value += (clamp(dy * 6, -1, 1) - u.wave.bend.value) * 0.15;
      }
      if (u.tail) u.tail.rotation.y = -Math.sin(u.wph) * 0.5 * act;
    });
    if (stage.particles.bubbles && state.cond.aquarium.filter !== 'none') {
      const a: any = stage.particles.bubbles.geometry.attributes.position;
      for (let i: number = 0; i < a.count; i++) {
        let y: any = a.getY(i) + 0.025 + Math.random() * 0.01;
        if (y > stage.tank.h * 0.88) y = 0.3;
        a.setY(i, y);
      }
      a.needsUpdate = true;
      stage.particles.bubbles.visible = true;
    } else if (stage.particles.bubbles) stage.particles.bubbles.visible = false;
    if (stage.particles.caustics) {
      const mp: any = stage.particles.caustics.material.map;
      mp.offset.x = Math.sin(stage.frame * 0.0045) * 0.18;
      mp.offset.y = stage.frame * 0.0007;
    }
    if (stage.particles.shafts)
      stage.particles.shafts.forEach((sh: any) => {
        sh.material.opacity =
          (sh.userData.base ?? 0.07) *
          (0.65 + 0.35 * Math.sin(stage.frame * 0.012 + sh.userData.phase));
        sh.rotation.z = Math.sin(stage.frame * 0.003 + sh.userData.phase) * 0.12;
      });
    if (stage.waterSurf && stage.frame % 2 === 0) {
      const p: any = stage.waterSurf.geometry.attributes.position;
      for (let i: number = 0; i < p.count; i++) {
        p.setY(
          i,
          Math.sin(p.getX(i) * 1.6 + stage.frame * 0.04) * 0.02 +
            Math.cos(p.getZ(i) * 2.1 + stage.frame * 0.03) * 0.015,
        );
      }
      p.needsUpdate = true;
    }
    plantMeshes.forEach((g, i) => {
      g.rotation.z = Math.sin(stage.frame * 0.02 + i) * 0.035;
      if (g.userData.floating)
        g.position.y = stage.tank.h * 0.9 + Math.sin(stage.frame * 0.04 + i) * 0.02;
    });
  } else {
    if (stage.particles.snow && stage.particles.snow.visible) {
      const a: any = stage.particles.snow.geometry.attributes.position;
      for (let i: number = 0; i < a.count; i++) {
        let y: number = a.getY(i) - 0.03 - (i % 7) * 0.003;
        if (y < 0.05) y = 14;
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(stage.frame * 0.02 + i) * 0.006);
      }
      a.needsUpdate = true;
    }
    if (stage.particles.rain && stage.particles.rain.visible) {
      const a: any = stage.particles.rain.geometry.attributes.position;
      for (let i: number = 0; i < a.count; i += 2) {
        let y: number = a.getY(i) - 0.25;
        if (y < 0.5) y = 12;
        a.setY(i, y);
        a.setY(i + 1, y + 0.5);
      }
      a.needsUpdate = true;
    }
    stage.clouds.forEach((cl: any) => {
      cl.position.x += cl.userData.speed;
      if (cl.position.x > 55) cl.position.x = -55;
    });
    stage.bees.forEach((b: any) => {
      if (!b.visible) return;
      const u: any = b.userData;
      u.ang += 0.03;
      b.position.set(
        u.cx + Math.cos(u.ang) * u.r,
        u.h + Math.sin(u.ang * 2.3) * 0.25,
        u.cz + Math.sin(u.ang) * u.r,
      );
      b.rotation.y = -u.ang + Math.PI / 2;
      b.children[0].rotation.x = Math.sin(stage.frame * 1.5) * 0.6;
    });
    plantMeshes.forEach((g, i) => {
      g.rotation.x = Math.sin(stage.frame * 0.025 + i) * 0.025;
    });
  }
}
