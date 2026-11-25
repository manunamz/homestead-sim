/**
 * The camera's orbit, with the feel of memory-den's tree view: a drag right turns
 * the eye round the target, a drag down lifts it over, and the wheel zooms in
 * proportion. Pure maths; the listeners live in orbit-controls.ts.
 */

import { clamp } from '../sim/util';

/** The eye on its sphere: bearing (theta), angle down from overhead (phi), distance. */
export interface OrbitPose {
  theta: number;
  phi: number;
  dist: number;
}

/** A key's drag, in px. */
export interface KeyDrag {
  dx: number;
  dy: number;
}

// a drag's turn and lift per px, the wheel's zoom per px of deltaY
const DRAG_TURN: number = 0.006;
const DRAG_LIFT: number = 0.005;
const WHEEL_ZOOM: number = 0.0015;
// from nearly overhead to just above the ground
const PHI: number[] = [0.12, 1.5];
const DIST: number[] = [5, 60];
// an arrow turns or lifts the eye as a drag that long; `=` and `-` zoom as the wheel rolled that far
const KEY_ZOOM: number = 240;
const KEY_DRAG: Record<string, KeyDrag> = {
  ArrowLeft:  { dx: -44, dy: 0 },
  ArrowRight: { dx: 44,  dy: 0 },
  ArrowUp:    { dx: 0,   dy: -36 },
  ArrowDown:  { dx: 0,   dy: 36 },
};
const KEY_WHEEL: Record<string, number> = { '=': -KEY_ZOOM, '+': -KEY_ZOOM, '-': KEY_ZOOM };

export function orbitDrag(pose: OrbitPose, dx: number, dy: number): OrbitPose {
  return {
    theta: pose.theta + dx * DRAG_TURN,
    phi: clamp(pose.phi - dy * DRAG_LIFT, PHI[0], PHI[1]),
    dist: pose.dist,
  };
}

export function orbitZoom(pose: OrbitPose, deltaY: number): OrbitPose {
  const dist: number = clamp(pose.dist * Math.exp(deltaY * WHEEL_ZOOM), DIST[0], DIST[1]);
  return { theta: pose.theta, phi: pose.phi, dist };
}

/** The pose a key leads to, or null for a key the orbit does not use. */
export function orbitKey(pose: OrbitPose, key: string): OrbitPose | null {
  const drag: KeyDrag | undefined = KEY_DRAG[key];
  if (drag) return orbitDrag(pose, drag.dx, drag.dy);
  const wheel: number | undefined = KEY_WHEEL[key];
  return wheel === undefined ? null : orbitZoom(pose, wheel);
}

/** The distance a glide has reached at progress u in 0..1, leaving and landing at rest. */
export function glideDist(from: number, to: number, u: number): number {
  return from + (to - from) * (u * u * (3 - 2 * u));
}
