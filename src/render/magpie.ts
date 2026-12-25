import * as THREE from 'three';
import { damp } from '../core/math';
import type { Flight } from '../game/flight';
import { AHEAD, isDropped, magpieAt } from '../game/magpie';
import { solidMaterial } from './materials';
import { buildLoot, buildMagpie, buildMagpieWing } from './models/magpie';

const MOST_LOOT = 6;

/** The thief and the presents she has lost. */
export class MagpieView {
  readonly group = new THREE.Group();
  private readonly bird = new THREE.Group();
  private readonly wings: THREE.Mesh[] = [];
  private readonly loot: THREE.Mesh[] = [];
  private readonly material = solidMaterial({ snow: 0, roughness: 0.45, rim: 0.9 });
  /** The parachutes are open below. */
  private readonly cloth = solidMaterial({ snow: 0, roughness: 0.7, rim: 0.4, side: THREE.DoubleSide });
  private lastX = 0;
  private lean = 0;

  constructor() {
    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
      const result = new THREE.Mesh(geometry, material);
      result.castShadow = true;
      result.frustumCulled = false;
      return result;
    };
    const wing = buildMagpieWing();
    for (const side of [-1, 1]) {
      const one = mesh(wing, this.material);
      one.position.set(side * 0.45, 0.25, -0.35);
      one.rotation.y = side < 0 ? Math.PI : 0;
      this.wings.push(one);
    }
    this.bird.add(mesh(buildMagpie(), this.material), ...this.wings);
    this.bird.scale.setScalar(2);
    const shape = buildLoot();
    for (let i = 0; i < MOST_LOOT; i++) this.loot.push(mesh(shape, this.cloth));
    this.group.add(this.bird, ...this.loot);
  }

  update(flight: Flight, time: number, dt: number): void {
    const { theft } = flight;
    const at = theft && flight.phase === 'flying' ? magpieAt(theft, flight.s) : null;
    this.bird.visible = at !== null;
    if (at) {
      const turn = dt > 0 ? (at.x - this.lastX) / dt : 0;
      this.lastX = at.x;
      this.lean = damp(this.lean, Math.max(-1, Math.min(1, turn / 16)), 5, dt);
      this.bird.position.set(at.x, at.y + Math.sin(time * 9) * 0.16, -at.s);
      this.bird.rotation.set(0.08, -this.lean * 0.7, -this.lean * 0.5, 'YXZ');
      const beat = Math.sin(time * 9 - 0.6) * 0.62 + 0.18;
      this.wings.forEach((wing, i) => (wing.rotation.z = i ? beat : -beat));
    }
    this.loot.forEach((mesh, i) => {
      const item = theft?.loot[i];
      const ahead = item ? item.s - flight.s : 0;
      mesh.visible = item !== undefined && ahead > -9 && isDropped(item, flight.s) && !flight.caughtLoot.has(item.id);
      if (!mesh.visible || !item) return;
      // The parachute opens while the present falls out of the sack.
      const open = Math.min(1, (AHEAD - ahead) / 6);
      mesh.position.set(item.x, item.y + Math.sin(time * 2 + i) * 0.18, -item.s);
      mesh.rotation.set(0, time * 0.7 + i, Math.sin(time * 1.7 + i) * 0.12);
      mesh.scale.setScalar(Math.max(0.05, open));
    });
  }

  dispose(): void {
    const seen = new Set<THREE.BufferGeometry>();
    this.group.traverse((object) => object instanceof THREE.Mesh && seen.add(object.geometry));
    seen.forEach((geometry) => geometry.dispose());
    this.material.dispose();
    this.cloth.dispose();
    this.group.removeFromParent();
  }
}
