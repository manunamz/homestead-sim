import * as THREE from 'three';

import { paintSky } from './landscape';
import { col, stage } from './stage';
import { css } from '../ui/dom';

export const isDark = (): boolean =>
  document.documentElement.dataset.theme === 'dark' ||
  (document.documentElement.dataset.theme !== 'light' &&
    matchMedia('(prefers-color-scheme: dark)').matches);
export function theme(): void {
  if (!stage.scene) return;
  if (stage.mode === 'aquarium') {
    stage.scene.background = col(css('--surface-2'));
    stage.scene.fog = null;
  } else {
    stage.scene.background = col(isDark() ? '#1c3340' : '#bfe0f5');
    stage.scene.fog = new THREE.Fog(
      stage.scene.background.clone(),
      stage.mode === 'pasture' ? 60 : 40,
      stage.mode === 'pasture' ? 160 : 120,
    );
  }
  if (stage.sky) paintSky();
}
