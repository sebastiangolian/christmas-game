import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GIANT_PLACE, LAP } from '../src/render/finale';
import { GiantView } from '../src/render/giantView';

it('the sleigh flies its laps around the tree without touching the giant', () => {
  const { group } = new GiantView(new THREE.PointLight());
  const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
  // Half of the giant with both arms, and half of the sleigh.
  expect(Math.hypot(GIANT_PLACE.x, GIANT_PLACE.z) - LAP).toBeGreaterThan(size.x / 2 + 2);
});
