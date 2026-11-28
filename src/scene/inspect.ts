import * as THREE from 'three';

import { spawnFx } from './effect-acts';
import { render } from './loop';
import { fish, plantMeshes, stage } from './stage';
import { stopPlayback, tick } from '../ui/run';
import { state } from '../ui/state';

// camera override for close-up checks: Scene3D.cam(theta,phi,dist,x,y,z)
export function cam(t: any, p: any, d: any, x: any, y: any, z: any): void {
  stage.theta = t;
  stage.phi = p;
  stage.dist = d;
  if (x != null) stage.target.set(x, y, z);
  render();
}
export function focus(id: any, d: number = 4, ph: number = 1.2): boolean {
  const all: any[] = [...fish, ...plantMeshes];
  const f: any = all.find(g => g.userData.id === id && g.visible);
  if (!f) return false;
  const p: THREE.Vector3 = new THREE.Vector3();
  f.getWorldPosition(p);
  stage.target.copy(p);
  stage.target.y += 0.3;
  stage.dist = d;
  stage.phi = ph;
  render();
  return true;
}
function showcase(id: any, st: string = 'walk', th: number = 0, ph: number = 1.45, d: number = 2.6): boolean {
  const f: any = fish.find(g => g.userData.id === id && g.visible);
  if (!f) return false;
  stage.root.children.forEach((c: any) => {
    if (
      c !== f &&
      c !== stage.outdoorGround &&
      c !== stage.sky &&
      !c.isLight &&
      !(c.userData && c.userData.isTufts)
    )
      c.visible = false;
  });
  f.rotation.y = 0;
  const u: any = f.userData;
  u.state = st;
  u.timer = 1e9;
  u.heading = 0;
  stage.target.set(f.position.x, 0.45, f.position.z);
  stage.theta = th;
  stage.phi = ph;
  stage.dist = d;
  render();
  return true;
}
(window as any).BB3D = {
  cam,
  focus,
  showcase,
  result: (): any => state.result,
  programs: (): number => stage.renderer?.info.programs?.length ?? 0,
  // shader checks are off for speed, so this is where a broken shader shows up
  shaderErrors: (): string[] => {
    const gl: any = stage.renderer.getContext();
    return (stage.renderer.info.programs || [])
      .filter((p: any) => !gl.getProgramParameter(p.program, gl.LINK_STATUS))
      .map((p: any) => `${p.name}: ${gl.getProgramInfoLog(p.program)}`);
  },
  stepTo: (i: any): void => {
    stopPlayback();
    state.t = Math.max(0, i - 1);
    tick();
    if (i === 0) stage.evT = -1;
    state.playing = true;
    state.t = i;
    tick();
    state.playing = false;
  },
  fx: (): any => stage.FX.length,
  locked: (): number =>
    [...fish, ...plantMeshes, ...stage.predatorFigs, ...stage.rats].filter(m => m.userData.fxLock)
      .length,
  fire: (e: any): void => spawnFx(e, state.t),
  post: (on: any): void => {
    stage.postOn = on;
    render();
  },
  stats: (): any => ({
    mode: stage.mode,
    meshes: fish.length,
    visible: fish.filter(f => f.visible).length,
    ids: [...new Set(fish.map(f => f.userData.id))],
  }),
};
