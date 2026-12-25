import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import { solidMaterial, plainMaterial } from './materials';
import type { SleighLook } from '../game/sleighs';
import { TEAMS, type Team } from '../game/teams';
import { buildSleigh, buildTeam, HIPS, PLACES } from './models/sleigh';
import type { Sparks } from './points';

export interface Motion {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  speed: number;
  /** Direction of flight, turned from straight ahead. */
  heading?: number;
}

interface Deer {
  root: THREE.Group;
  legs: THREE.Mesh[];
  home: readonly [number, number];
  phase: number;
}

/** The sleigh with Santa and his team: placement, lean, gallop and the trail of stardust. */
export class SleighView {
  readonly group = new THREE.Group();
  private readonly cart = new THREE.Group();
  private readonly santa: THREE.Mesh;
  private readonly deer: Deer[] = [];
  private readonly reins: THREE.LineSegments;
  private readonly material = solidMaterial({ snow: 0, roughness: 0.5, rim: 0.9 });
  private readonly dust = new THREE.Color();
  private readonly dustEnd = new THREE.Color();
  private readonly meshes: THREE.Mesh[] = [];
  private readonly nose = new THREE.PointLight('#ff3a2a', 14, 14, 1.6);
  private gallop = 0;
  private lean = 0;
  private pitch = 0;
  private owed = 0;
  private cheer = 0;

  constructor(look: SleighLook, team: Team = TEAMS[0]) {
    const parts = buildSleigh(look);
    const animals = buildTeam(team.id);
    this.dust.set(look.dust);
    this.dustEnd.set(look.dustEnd);
    const mesh = (geometry: THREE.BufferGeometry): THREE.Mesh => {
      const result = new THREE.Mesh(geometry, this.material);
      result.castShadow = true;
      return result;
    };
    this.santa = mesh(parts.santa);
    this.santa.position.set(0, 0, 0.12);
    this.cart.add(mesh(parts.body), this.santa);
    this.group.add(this.cart);
    PLACES.forEach((home, i) => {
      const root = new THREE.Group();
      root.add(mesh(i === PLACES.length - 1 ? animals.leader : animals.animal));
      const legs = HIPS.map((hip) => {
        const leg = mesh(animals.leg);
        leg.position.set(...hip);
        root.add(leg);
        return leg;
      });
      if (i === PLACES.length - 1) {
        this.nose.position.set(0, 1.05, -1.9);
        root.add(this.nose);
      }
      root.scale.setScalar(0.86);
      this.group.add(root);
      this.deer.push({ root, legs, home, phase: i * 1.3 });
    });
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PLACES.length * 2 * 2 * 3), 3));
    this.reins = new THREE.LineSegments(lines, plainMaterial('#ffcf5a'));
    this.reins.frustumCulled = false;
    this.group.add(this.reins);
    // The team is long; a slightly smaller sleigh keeps the view ahead open.
    this.group.scale.setScalar(0.78);
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh) this.meshes.push(object);
    });
  }

  /** The red nose lights up the team from behind. Somebody who stands in front of it wants to see more than red. */
  set seenFromAround(on: boolean) {
    this.nose.intensity = on ? 2.5 : 14;
  }

  /** Santa throws his arms up. */
  celebrate(): void {
    this.cheer = 1;
  }

  update(motion: Motion, time: number, dt: number, sparks: Sparks, blink: boolean, comet: boolean): void {
    const { x, y, z, vx, vy, speed, heading = 0 } = motion;
    this.group.position.set(x, y + Math.sin(time * 2.1) * 0.12, z);
    // Only the meshes blink. Without the light of the nose every material would be compiled again.
    const shown = !blink || Math.sin(time * 34) > -0.2;
    for (const mesh of this.meshes) mesh.visible = shown;
    this.reins.visible = shown;
    this.lean = damp(this.lean, clamp(vx / 19, -1, 1), 8, dt);
    this.pitch = damp(this.pitch, clamp(vy / 13, -1, 1), 7, dt);
    this.group.rotation.set(this.pitch * 0.2, heading - this.lean * 0.3, -this.lean * 0.42, 'YXZ');
    this.cart.rotation.z = -this.lean * 0.12 + Math.sin(time * 2.6) * 0.02;
    this.cart.rotation.x = Math.sin(time * 1.9) * 0.025;
    this.cheer = Math.max(0, this.cheer - dt * 1.6);
    this.santa.position.y = Math.abs(Math.sin(this.cheer * Math.PI * 2)) * 0.32;
    this.gallop += dt * (5 + speed * 0.22);
    const line = this.reins.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.deer.forEach(({ root, legs, home, phase }, i) => {
      const step = this.gallop + phase;
      // Deer in front turn first, so the team bends into a curve.
      const lead = -home[1] / 7.6;
      root.position.set(home[0] + this.lean * lead * 1.5, Math.sin(step * 2) * 0.13 + this.pitch * lead * 0.9 - 0.1, home[1]);
      root.rotation.set(Math.sin(step * 2 + 0.8) * 0.07 + this.pitch * 0.1, -this.lean * 0.16 * lead, 0);
      legs.forEach((leg, n) => {
        const front = n < 2;
        leg.rotation.x = Math.sin(step * 2 + (front ? 0 : 2.3) + (n % 2) * 0.5) * 0.85 + (front ? -0.25 : 0.3);
      });
      for (const side of [0, 1]) {
        const at = (i * 2 + side) * 2;
        const dx = side ? 0.34 : -0.34;
        line.setXYZ(at, dx * 0.9, 0.95, -0.62);
        line.setXYZ(at + 1, root.position.x + dx, root.position.y + 0.3, root.position.z + 0.2);
      }
    });
    line.needsUpdate = true;
    this.trail(motion, dt, sparks, comet);
  }

  dispose(): void {
    const seen = new Set<THREE.BufferGeometry>();
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) seen.add(object.geometry);
    });
    seen.forEach((geometry) => geometry.dispose());
    this.material.dispose();
    this.group.removeFromParent();
  }

  private trail({ x, y, z, speed, heading = 0 }: Motion, dt: number, sparks: Sparks, comet: boolean): void {
    this.owed += dt * (comet ? 260 : 95);
    for (; this.owed > 1; this.owed--) {
      const side = Math.random() < 0.5 ? -0.66 : 0.66;
      sparks.add({
        x: x + side + (Math.random() - 0.5) * 0.3,
        y: y - 0.7 + (Math.random() - 0.5) * 0.25,
        z: z + (heading ? 0 : 1.4) - Math.random() * speed * dt,
        vx: (Math.random() - 0.5) * 1.6 - Math.sin(heading) * speed * 0.4, vy: (Math.random() - 0.7) * 1.3,
        vz: -Math.cos(heading) * speed * (0.35 + Math.random() * 0.3),
        life: 0.5 + Math.random() * 0.8, size: comet ? 0.75 : 0.42, grow: 0.2, color: this.dust, fade: this.dustEnd, strength: 0.85, drag: 0.8,
      });
    }
  }
}
