import assert from 'node:assert/strict';

import type { OrbitPose } from '../../src/scene/orbit';
import { glideDist, orbitDrag, orbitKey, orbitZoom } from '../../src/scene/orbit';

const POSE: OrbitPose = { theta: 1, phi: 1, dist: 20 };

const testPose = (params: { actl: OrbitPose | null, expd: OrbitPose }) => () => {
  assert.ok(params.actl);
  assert.ok(Math.abs(params.actl.theta - params.expd.theta) < 1e-9);
  assert.ok(Math.abs(params.actl.phi - params.expd.phi) < 1e-9);
  assert.ok(Math.abs(params.actl.dist - params.expd.dist) < 1e-9);
};

describe('orbit', () => {

  describe('drag', () => {

    it('right turns the eye round', testPose({ actl: orbitDrag(POSE, 100, 0), expd: { theta: 1.6, phi: 1, dist: 20 } }));

    it('down lifts the eye', testPose({ actl: orbitDrag(POSE, 0, 100), expd: { theta: 1, phi: 0.5, dist: 20 } }));

    it('stops nearly overhead', testPose({ actl: orbitDrag(POSE, 0, 9000), expd: { theta: 1, phi: 0.12, dist: 20 } }));

    it('stops above the ground', testPose({ actl: orbitDrag(POSE, 0, -9000), expd: { theta: 1, phi: 1.5, dist: 20 } }));

  });

  describe('zoom', () => {

    it('in proportion', testPose({ actl: orbitZoom(POSE, 100), expd: { theta: 1, phi: 1, dist: 20 * Math.exp(0.15) } }));

    it('no closer than 5', testPose({ actl: orbitZoom(POSE, -9000), expd: { theta: 1, phi: 1, dist: 5 } }));

    it('no farther than 60', testPose({ actl: orbitZoom(POSE, 9000), expd: { theta: 1, phi: 1, dist: 60 } }));

  });

  describe('keys', () => {

    it('right arrow is a drag right', testPose({ actl: orbitKey(POSE, 'ArrowRight'), expd: orbitDrag(POSE, 44, 0) }));

    it('down arrow is a drag down', testPose({ actl: orbitKey(POSE, 'ArrowDown'), expd: orbitDrag(POSE, 0, 36) }));

    it('equals zooms in', testPose({ actl: orbitKey(POSE, '='), expd: orbitZoom(POSE, -240) }));

    it('other keys are left alone', () => {
      assert.equal(orbitKey(POSE, 'q'), null);
    });

  });

  it('a glide leaves and lands on its ends', () => {
    assert.deepEqual([0, 0.5, 1].map((u) => glideDist(10, 20, u)), [10, 15, 20]);
  });

});
