import { cam, focus } from './inspect';
import { init, setMode, sync } from './lifecycle';
import { render } from './loop';
import { stage } from './stage';
import { update } from './update';

// used by the close-up screenshot checks
export const Scene3D: any = {
  init,
  setMode,
  sync,
  update,
  render,
  cam,
  focus,
  holding: (): boolean => performance.now() < stage.holdUntil,
};
