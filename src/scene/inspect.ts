import * as THREE from 'three';

import { spawnFx } from './effect-acts';
import { render } from './loop';
import { fish, plantMeshes, stage } from './stage';
import { stopPlayback, tick } from '../ui/run';
import { state } from '../ui/state';

// camera override for close-up checks: Scene3D.cam(theta,phi,dist,x,y,z)
export function cam(t: any, p: any, d: any, x: any, y: any, z: any) {
  stage.theta = t;
  stage.phi = p;
  stage.dist = d;
  if (x != null) stage.target.set(x, y, z);
  render();
}
export function focus(id: any, d = 4, ph = 1.2) {
  const all = [...fish, ...plantMeshes];
  const f = all.find(g => g.userData.id === id && g.visible);
  if (!f) return false;
  const p = new THREE.Vector3();
  f.getWorldPosition(p);
  stage.target.copy(p);
  stage.target.y += 0.3;
  stage.dist = d;
  stage.phi = ph;
  render();
  return true;
}
function showcase(id: any, st = 'walk', th = 0, ph = 1.45, d = 2.6) {
  const f = fish.find(g => g.userData.id === id && g.visible);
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
  const u = f.userData;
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
  result: () => state.result,
  stepTo: (i: any) => {
    stopPlayback();
    state.t = Math.max(0, i - 1);
    tick();
    if (i === 0) stage.evT = -1;
    state.playing = true;
    state.t = i;
    tick();
    state.playing = false;
  },
  fx: () => stage.FX.length,
  locked: () =>
    [...fish, ...plantMeshes, ...stage.predatorFigs, ...stage.rats].filter(m => m.userData.fxLock)
      .length,
  fire: (e: any) => spawnFx(e, state.t),
  post: (on: any) => {
    stage.postOn = on;
    render();
  },
  stats: () => ({
    mode: stage.mode,
    meshes: fish.length,
    visible: fish.filter(f => f.visible).length,
    ids: [...new Set(fish.map(f => f.userData.id))],
  }),
};
