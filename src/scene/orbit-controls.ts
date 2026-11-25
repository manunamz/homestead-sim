/** Drag, wheel and keys for the scene camera. */

import type { OrbitPose } from './orbit';
import { render } from './loop';
import { glideDist, orbitDrag, orbitKey, orbitZoom } from './orbit';
import { box, reduced, stage } from './stage';

const GLIDE_MS: number = 650;
let glideRaf: number = 0;

const poseNow = (): OrbitPose => ({ theta: stage.theta, phi: stage.phi, dist: stage.dist });

function place(pose: OrbitPose): void {
  cancelAnimationFrame(glideRaf);
  stage.theta = pose.theta;
  stage.phi = pose.phi;
  stage.dist = pose.dist;
  render();
}

/** Back to the distance the scene was framed at. */
function frameScene(): void {
  const from: number = stage.dist;
  const t0: number = performance.now();
  const step = (now: number): void => {
    const u: number = reduced ? 1 : Math.min(1, Math.max(0, (now - t0) / GLIDE_MS));
    stage.dist = glideDist(from, stage.homeDist, u);
    render();
    if (u < 1) glideRaf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(glideRaf);
  glideRaf = requestAnimationFrame(step);
}

function onKey(e: KeyboardEvent): void {
  const full: boolean = document.body.classList.contains('viewer-locked');
  const focused: Element | null = document.activeElement;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (focused !== box && !(full && !/INPUT|SELECT|TEXTAREA/.test(focused?.tagName ?? ''))) return;
  const pose: OrbitPose | null = orbitKey(poseNow(), e.key);
  if (pose) place(pose);
  else if (e.key.toLowerCase() === 'f') frameScene();
  else return;
  e.preventDefault();
}

export function bindOrbit(): void {
  let drag: PointerEvent | null = null;
  box.addEventListener('pointerdown', (e: PointerEvent) => {
    if ((e.target as Element).closest('button,.hud,.scene-labels')) return;
    drag = e;
    box.setPointerCapture(e.pointerId);
    box.style.cursor = 'grabbing';
  });
  box.addEventListener('pointermove', (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    place(orbitDrag(poseNow(), e.clientX - drag.clientX, e.clientY - drag.clientY));
    drag = e;
  });
  const drop = (): void => {
    drag = null;
    box.style.cursor = 'grab';
  };
  box.addEventListener('pointerup', drop);
  box.addEventListener('pointercancel', drop);
  box.addEventListener(
    'wheel',
    (e: WheelEvent) => {
      e.preventDefault();
      place(orbitZoom(poseNow(), e.deltaY));
    },
    { passive: false },
  );
  document.addEventListener('keydown', onKey);
}
