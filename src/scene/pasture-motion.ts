import { cellBounds } from './pasture';
import { stepRats } from './rodents';
import { R, fish, stage } from './stage';
import { clamp } from '../sim/util';
import { state } from '../ui/state';

export function animatePasture(): void {
  stepRats();
  const occ: any =
    state.result && (state.result as any).series.occupied ? (state.result as any).series.occupied[state.t] : 0;
  const b: any = cellBounds(occ);
  const threat: any = stage.predatorFigs.find((g: any) => g.visible);
  fish.forEach(g => {
    if (!g.visible) return;
    const u: any = g.userData;
    if (u.kind === 'static' || u.bees || u.fxLock) return;
    u.gait = u.gait || 0;
    const cat: boolean = u.id === 'barncat';
    u.state = u.state || (cat ? 'alert' : u.graze ? 'graze' : 'walk');
    // threat response
    let fleeing: boolean = false;
    if (threat) {
      const dx: number = threat.position.x - g.position.x,
        dz: number = threat.position.z - g.position.z;
      const dist2: number = dx * dx + dz * dz;
      if (u.sp.guard && !u.sp.alarm) {
        const ang: number = Math.atan2(-dz, dx);
        u.heading = ang;
        u.state = 'walk';
        u.speedMul = 2.2;
      } else if ((u.sp.vuln[1] >= 0.4 || u.sp.vuln[0] >= 0.5) && dist2 < 100) {
        u.heading = Math.atan2(dz, -dx);
        u.state = 'walk';
        u.speedMul = 1.8;
        fleeing = true;
      } else if (u.state === 'rest') {
        u.state = 'alert';
        u.timer = 120;
      }
    } else {
      u.speedMul = 1;
    }
    u.timer--;
    if (cat) {
      if (u.state === 'graze') u.state = 'alert';
      if (u.timer <= 0) {
        u.state = u.state === 'walk' ? (Math.random() < 0.4 ? 'rest' : 'alert') : 'walk';
        u.timer = u.state === 'walk' ? R(120, 300) : R(150, 420);
        const seen: any = stage.rats.filter((r: any) => r.visible && !r.userData.fxLock);
        if (u.state === 'walk' && seen.length) {
          const r: any = seen[Math.floor(Math.random() * seen.length)];
          u.heading = Math.atan2(-(r.position.z - g.position.z), r.position.x - g.position.x);
        } else if (u.state === 'walk') u.heading += R(-1.6, 1.6);
      }
    } else if (u.timer <= 0 && !threat) {
      const r: number = Math.random();
      if (u.state === 'rest') u.state = 'graze';
      else if (u.ruminant && r < 0.14) u.state = 'rest';
      else if (u.state === 'graze') u.state = r < 0.6 ? 'walk' : 'graze';
      else u.state = 'graze';
      u.timer = u.state === 'rest' ? R(400, 900) : u.state === 'walk' ? R(60, 220) : R(120, 320);
      if (u.state === 'walk') u.heading += R(-1.4, 1.4);
    }
    const base: number = u.kind === 'bird' ? 0.012 : u.sp.au >= 1 ? 0.011 : 0.0085;
    const speed: number = base * (u.speedMul || 1);
    const moving: boolean =
      u.state === 'walk' || (u.state === 'graze' && (Math.floor(stage.frame / 90) + u.i) % 3 === 0);
    if (moving) {
      const sp: number = u.state === 'graze' ? speed * 0.35 : speed;
      g.position.x += Math.cos(u.heading) * sp;
      g.position.z -= Math.sin(u.heading) * sp;
      if (cat || u.sp.coop || u.sp.tags.includes('hutch')) {
        const dx: number = g.position.x - u.home[0],
          dz: number = g.position.z - u.home[1];
        if (dx * dx + dz * dz > (cat ? 9 : 4) && !fleeing) {
          u.heading = Math.atan2(-(u.home[1] - g.position.z), u.home[0] - g.position.x);
        }
      }
      const free: any = u.sp.coop || u.sp.tags.includes('hutch');
      const bx0: number = cat ? u.home[0] - 3.2 : free ? -stage.paddock.w / 2 + 0.8 : b.x0,
        bx1: any = cat ? u.home[0] + 4 : free ? stage.paddock.w / 2 - 0.8 : b.x1,
        bz0: any = cat ? u.home[1] - 0.8 : free ? -stage.paddock.d / 2 + 0.8 : b.z0,
        bz1: any = cat ? u.home[1] + 2.6 : free ? stage.paddock.d / 2 - 0.8 : b.z1;
      if (g.position.x < bx0 || g.position.x > bx1) {
        u.heading = Math.PI - u.heading;
        g.position.x = clamp(g.position.x, bx0, bx1);
      }
      if (g.position.z < bz0 || g.position.z > bz1) {
        u.heading = -u.heading;
        g.position.z = clamp(g.position.z, bz0, bz1);
      }
      let dy: number = u.heading - g.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      g.rotation.y += dy * 0.12;
      u.gait += (sp * (u.kind === 'bird' ? 26 : 12)) / (u.legLen || 0.3);
    }
    // flocking for sheep and goats: drift toward the group centre when walking
    if (
      u.state === 'walk' &&
      !threat &&
      (u.sp.id === 'sheep' || u.sp.id === 'goat' || u.sp.id === 'ram')
    ) {
      const mates: any[] = fish.filter(
        o =>
          o.visible &&
          o.userData.sp &&
          (o.userData.sp.id === 'sheep' ||
            o.userData.sp.id === 'goat' ||
            o.userData.sp.id === 'ram'),
      );
      if (mates.length > 2) {
        let cx: number = 0,
          cz: number = 0;
        mates.forEach(o => {
          cx += o.position.x;
          cz += o.position.z;
        });
        cx /= mates.length;
        cz /= mates.length;
        const dx: number = cx - g.position.x,
          dz: number = cz - g.position.z;
        if (dx * dx + dz * dz > 9) {
          const ang: number = Math.atan2(-dz, dx);
          let d: number = ang - u.heading;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          u.heading += d * 0.02;
        }
      }
    }
    // legs, body, head, tail
    const walkAmp: number = moving ? (u.state === 'graze' ? 0.18 : 0.42) * (u.speedMul > 1 ? 1.3 : 1) : 0;
    if (u.kind === 'quad') {
      const resting: boolean = u.state === 'rest';
      u.restF = u.restF === undefined ? 0 : u.restF + ((resting ? 1 : 0) - u.restF) * 0.04;
      const rf: any = u.restF;
      const PH: number[] = [Math.PI * 0.5, Math.PI * 1.5, 0, Math.PI];
      /* four-beat lateral walk: left hind, left fore, right hind, right fore */ u.legs.forEach(
        (leg: any, i: number) => {
          const swing: number = Math.sin(u.gait + PH[i]) * walkAmp * (1 - rf);
          const lift: number = moving ? Math.max(0, Math.cos(u.gait + PH[i])) : 0;
          leg.rotation.z = swing + rf * (i < 2 ? 1.5 : -1.5);
          leg.scale.y = 1 - rf * 0.55;
          leg.position.y = u.legLen * (1 - rf * 0.55);
          if (u.knees && u.knees[i])
            u.knees[i].rotation.z = (i < 2 ? -1 : 1) * (lift * 0.7 + rf * 1.2);
        },
      );
      u.body.position.y =
        -u.legLen * 0.55 * rf + (moving ? Math.abs(Math.sin(u.gait * 2)) * 0.02 : 0);
      u.tail.position.y =
        u.tail.userData.y0 === undefined
          ? (u.tail.userData.y0 = u.tail.position.y)
          : u.tail.userData.y0 - u.legLen * 0.55 * rf;
      u.head.position.y =
        u.head.userData.y0 === undefined
          ? (u.head.userData.y0 = u.head.position.y)
          : u.head.userData.y0 - u.legLen * 0.55 * rf;
      u.legs.forEach((l: any) => (l.visible = true));
      const target: number =
        u.state === 'graze' && !moving
          ? -(u.neckAng + 0.55)
          : u.state === 'alert' || (threat && !u.sp.guard)
            ? 0.25
            : u.state === 'rest'
              ? -0.15
              : moving
                ? Math.sin(u.gait * 2) * 0.025
                : 0;
      u.head.rotation.z += (target - u.head.rotation.z) * 0.06;
      const tt: number = stage.frame / 60,
        ph0: any = u.i * 1.73 + (u.phase || 0) + u.sp.id.length * 0.9;
      const br: number = 1 + 0.016 * Math.sin(tt * 6.283 * (u.wool ? 0.38 : 0.45) + ph0);
      u.body.scale.set(1, 1 + (br - 1) * 0.3, br);
      u.body.rotation.x = moving
                         ? Math.sin(u.gait) * 0.04
                         : 0; /* breathing; hip roll at the walk */
      let yaw: number = 0;
      if (u.state === 'graze' && !moving) {
        yaw = Math.sin(tt * 0.9 + ph0) * 0.24;
        u.head.rotation.z += Math.sin(tt * 6.283 + ph0) * 0.012;
      } else if (u.state === 'rest' && u.ruminant) {
        yaw = Math.sin(tt * 6.283 * 1.1 + ph0) * 0.04;
      }
      u.head.rotation.y +=
        (yaw - u.head.rotation.y) *
        0.12; /* grazing sweep with bite tugs; chewing cud while lying */
      u.swishT = (u.swishT ?? R(200, 1500)) - 1;
      if (u.swishT < -200) u.swishT = R(600, 1800);
      const burst: number = u.swishT < 0 ? Math.sin((-u.swishT / 200) * Math.PI) : 0;
      u.tail.rotation.x =
        Math.sin(tt * 1.26 + ph0) * 0.09 + Math.sin(tt * 6.283 * 1.0 + ph0) * 0.7 * burst;
      u.tail.rotation.z = moving ? Math.sin(u.gait) * 0.1 : 0;
    } else {
      u.legs.forEach((leg: any, i: any) => {
        leg.rotation.z = Math.sin(u.gait + (i ? Math.PI : 0)) * walkAmp * 1.4;
      });
      const peck: number =
        u.state === 'graze' && !moving ? Math.max(0, Math.sin(stage.frame * 0.35 + u.phase)) : 0;
      const target: number = -(u.neckAng + 0.5) * peck * peck + (moving ? Math.sin(u.gait) * 0.15 : 0);
      u.head.rotation.z += (target - u.head.rotation.z) * 0.3;
      const flap: number = fleeing || u.state === 'alert' ? Math.sin(stage.frame * 0.9) * 0.9 : 0;
      u.wings.rotation.x = flap;
      u.body.position.y = moving ? Math.abs(Math.sin(u.gait)) * 0.01 : 0;
    }
  });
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
  stage.predatorFigs.forEach((g: any, c: number) => {
    if (!g.visible || g.userData.fxLock) return;
    const u: any = g.userData.pred;
    u.t++;
    const { w, d } = stage.paddock;
    const far: number = w / 2 + 7,
      near: number = w / 2 + 1.1 + c * 0.25;
    const phase: string = u.t < 140 ? 'approach' : u.t < 620 ? 'prowl' : 'retreat';
    const x: number =
      phase === 'approach'
        ? far - (far - near) * (u.t / 140)
        : phase === 'prowl'
          ? near
          : near + (far - near) * ((u.t - 620) / 160);
    const z: number = u.side * d * 0.35 * Math.sin(u.t * 0.012) + (c === 0 ? -d / 2 + 1 : 0);
    const px: any = g.position.x,
      pz: any = g.position.z;
    g.position.x = x * (u.side > 0 ? 1 : -1);
    g.position.z = z;
    const dx: number = g.position.x - px,
      dz: number = g.position.z - pz;
    const mv: number = Math.hypot(dx, dz);
    if (mv > 1e-4) {
      const ang: number = Math.atan2(-dz, dx);
      let dd: number = ang - g.rotation.y;
      dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      g.rotation.y += dd * 0.2;
    }
    const ud: any = g.userData;
    ud.gait = (ud.gait || 0) + (mv * 14) / (ud.legLen || 0.3);
    ud.legs.forEach((leg: any, i: number) => {
      leg.rotation.z =
        Math.sin(ud.gait + (i === 0 || i === 3 ? 0 : Math.PI)) * (mv > 0.004 ? 0.45 : 0.15);
    });
    if (ud.head) {
      ud.head.rotation.z =
        phase === 'prowl' ? -(ud.neckAng + 0.25) + Math.sin(u.t * 0.05) * 0.15 : -0.05;
    }
    ud.tail.rotation.x = Math.sin(u.t * 0.1) * 0.2;
    if (u.t > 780) {
      g.visible = false;
    }
  });
  if (stage.hawk) {
    if (stage.hawk.visible && !stage.hawk.userData.fxLock) {
      stage.hawk.userData.t = (stage.hawk.userData.t || 0) + 1;
      const t: any = stage.hawk.userData.t;
      const r: number = 4 + Math.sin(t * 0.01) * 1.5;
      stage.hawk.position.set(
        stage.hawk.userData.cx + Math.cos(t * 0.02) * r,
        5.5 + Math.sin(t * 0.03) * 0.6,
        stage.hawk.userData.cz + Math.sin(t * 0.02) * r,
      );
      stage.hawk.rotation.y = -t * 0.02 + Math.PI / 2;
      stage.hawk.rotation.z = 0.3;
      if (t > 900) stage.hawk.visible = false;
    }
  }
}
