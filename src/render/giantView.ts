import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../core/math';
import { HEART_SIZE, HEART_Y, type Giant } from '../game/giant';
import { Random } from '../core/random';
import { Builder } from './builder';
import { solidMaterial } from './materials';

const SNOW: [string, string] = ['#a9c0ea', '#ffffff'];
const ICE: [string, string] = ['#4f96dc', '#dff4ff'];

const lump = (b: Builder, random: Random, at: readonly [number, number, number], radius: number, stretch: readonly [number, number, number], count: number): void => {
  b.ball(radius, { paint: SNOW, at, scale: stretch }, 26);
  // Smaller lumps, so he looks heaped up by the wind.
  for (let i = 0; i < count; i++) {
    const angle = random.range(0, Math.PI * 2);
    const up = random.range(-0.6, 0.75);
    const flat = Math.sqrt(1 - up * up);
    // Face and chest stay smooth.
    if (Math.sin(angle) * flat > 0.42) continue;
    b.ball(radius * random.range(0.2, 0.36), {
      paint: SNOW,
      at: [at[0] + Math.cos(angle) * flat * radius * stretch[0] * 0.86, at[1] + up * radius * stretch[1] * 0.9, at[2] + Math.sin(angle) * flat * radius * stretch[2] * 0.86],
    }, 12);
  }
};

const spike = (b: Builder, at: [number, number, number], length: number, turn: [number, number, number], width = 0.7): void => {
  b.add(new THREE.CylinderGeometry(0.03, width, length, 6), { paint: ICE, at, turn, glow: 0.18 });
};

const body = (): THREE.BufferGeometry => {
  const b = new Builder();
  const random = Random.for(12);
  lump(b, random, [0, 5, 0], 7.6, [1.12, 0.95, 0.95], 26);
  lump(b, random, [0, HEART_Y, 0], 6.4, [1.12, 0.98, 0.88], 24);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) spike(b, [side * (4 + i * 0.7), 19.4 - i * 0.75, -1.5 + i * 0.3], 3.6 - i * 0.35, [0.1, 0, -side * (0.35 + i * 0.17)]);
  for (const x of [-1, 1]) b.ball(2.6, { paint: SNOW, at: [x * 4.4, 0.9, 2.6], scale: [1.1, 0.75, 1.4] }, 14);
  // A dark hollow for the heart.
  b.ball(2.35, { paint: '#26407c', at: [0, HEART_Y, 4.05], scale: [1.05, 1, 0.75], snow: 0 }, 18);
  b.ring(2.35, 0.42, { paint: ICE, at: [0, HEART_Y, 4.95], glow: 0.2, snow: 0.4 }, 16);
  return b.build().geometry;
};

/** The head around its own middle, without eyes and mouth. */
const head = (): THREE.BufferGeometry => {
  const b = new Builder();
  const random = Random.for(13);
  lump(b, random, [0, 0, 0], 3.9, [1.08, 0.96, 0.95], 15);
  b.add(new THREE.ConeGeometry(0.62, 3.2, 9), { paint: ['#e8651e', '#ffa14a'], at: [0, -0.2, 4.7], turn: [Math.PI / 2, 0, 0], snow: 0.3 });
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI * (0.08 + (i / 8) * 0.84);
    spike(b, [Math.cos(angle) * 3.6, Math.sin(angle) * 3.5, -0.3], 2 + (i % 2) * 1.6, [0, 0, angle - Math.PI / 2], 0.6);
  }
  // Icicle beard.
  for (let i = 0; i < 9; i++) {
    const x = -2.4 + i * 0.6;
    const length = 2.2 - Math.abs(x) * 0.45 + (i % 2) * 0.5;
    b.tube(0.3, 0.02, length, { paint: ICE, at: [x, -2.5 - length / 2 + Math.abs(x) * 0.2, 2.9 - Math.abs(x) * 0.35], glow: 0.14, snow: 0.3 }, 6);
  }
  return b.build().geometry;
};

const face = (happy: boolean): THREE.BufferGeometry => {
  const b = new Builder();
  for (const side of [-1, 1]) {
    b.ball(0.78, { paint: '#14224e', at: [side * 1.45, 0.75, 3.12], scale: [1, 1.1, 0.5], snow: 0 }, 14);
    b.ball(happy ? 0.52 : 0.4, { paint: happy ? '#ffd98a' : '#7fe4ff', at: [side * 1.42, 0.75, 3.42], scale: [1, happy ? 1.15 : 0.8, 0.5], glow: happy ? 1.5 : 3 }, 12);
    b.block(1.9, 0.5, 0.7, 0.2, { paint: SNOW, at: [side * 1.5, happy ? 2.15 : 1.72, 3.3], turn: [0, 0, side * (happy ? -0.16 : 0.42)] });
    if (happy) b.ball(0.55, { paint: '#ff8fa0', at: [side * 2.4, -0.45, 2.75], scale: [1, 0.6, 0.4], glow: 0.35 }, 10);
  }
  b.ring(1.05, 0.2, { paint: '#14224e', at: [0, happy ? -0.95 : -2.1, 3.35], turn: [0, 0, happy ? Math.PI : 0], snow: 0 }, 14, Math.PI);
  return b.build().geometry;
};

const arm = (side: number): THREE.BufferGeometry => {
  const b = new Builder();
  const random = Random.for(14, side);
  // From the shoulder down and forwards.
  lump(b, random, [side * 1.6, -1.2, 0.4], 2.3, [1, 1.1, 1], 4);
  lump(b, random, [side * 2.9, -4.4, 1.5], 2, [0.95, 1.3, 1], 4);
  lump(b, random, [side * 3.3, -7.8, 3], 2.4, [1, 1, 1], 5);
  for (let i = 0; i < 3; i++) b.ball(0.85, { paint: SNOW, at: [side * 3.3 + (i - 1) * 1.3, -8.8, 5], scale: [0.9, 0.9, 1.5] }, 9);
  for (let i = 0; i < 3; i++) spike(b, [side * (3.6 + i * 0.3), -3.4 - i * 1.4, 0.2], 2.2, [0, 0, -side * 1.2], 0.45);
  return b.build().geometry;
};

const heart = (): THREE.BufferGeometry => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -1.5);
  shape.bezierCurveTo(-2.4, 0.1, -1.7, 1.75, -0.75, 1.55);
  shape.bezierCurveTo(-0.3, 1.45, 0, 1.1, 0, 0.8);
  shape.bezierCurveTo(0, 1.1, 0.3, 1.45, 0.75, 1.55);
  shape.bezierCurveTo(1.7, 1.75, 2.4, 0.1, 0, -1.5);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.35, bevelSegments: 3, curveSegments: 10 });
  geometry.translate(0, 0, -0.25);
  return new Builder().add(geometry, { paint: '#ffffff', glow: 1 }).build().geometry;
};

const COLD = new THREE.Color('#4aa8ff');
const WARM = new THREE.Color('#ff3352');

/** The Snow Giant. He stands in front of the sleigh, and later next to the tree. */
export class GiantView {
  readonly group = new THREE.Group();
  private readonly material = solidMaterial({ snow: 0.4, rim: 1 });
  private readonly glow = { value: 0.8 };
  private readonly heartMaterial = solidMaterial({ snow: 0, rim: 0, glow: this.glow });
  private readonly heart: THREE.Mesh;
  private readonly head = new THREE.Group();
  private readonly faces: [THREE.Mesh, THREE.Mesh];
  private readonly arms: [THREE.Mesh, THREE.Mesh];
  private pulse = 0;

  constructor(private readonly light: THREE.PointLight) {
    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material = this.material): THREE.Mesh => {
      const result = new THREE.Mesh(geometry, material);
      result.castShadow = true;
      result.frustumCulled = false;
      return result;
    };
    this.heart = mesh(heart(), this.heartMaterial);
    this.heart.position.set(0, HEART_Y, 5.9);
    this.faces = [mesh(face(false)), mesh(face(true))];
    this.head.add(mesh(head()), ...this.faces);
    this.head.position.set(0, 23.6, 0.8);
    this.arms = [mesh(arm(-1)), mesh(arm(1))];
    this.arms[0].position.set(-6.2, 18.6, 0.4);
    this.arms[1].position.set(6.2, 18.6, 0.4);
    this.group.add(mesh(body()), this.head, ...this.arms, this.heart);
  }

  /** A present has reached the heart. */
  beat(): void {
    this.pulse = 1;
  }

  /** `home` is his place next to the tree; he walks there when his heart is warm. */
  update(giant: Giant, sleighS: number, home: { x: number; z: number }, time: number, dt: number): void {
    const warmth = giant.warmth / HEART_SIZE;
    const calm = giant.warm ? smoothstep(0, 1.2, giant.since) : 0;
    const walk = giant.warm ? smoothstep(0.4, 4.2, giant.since) : 0;
    this.pulse = Math.max(0, this.pulse - dt * 2.4);
    this.group.position.set(
      lerp(giant.x(), home.x, walk),
      Math.abs(Math.sin(time * 2.6)) * 0.5 * (1 - walk * 0.4),
      lerp(-(sleighS + giant.ahead), home.z, walk),
    );
    this.group.rotation.set(0, lerp(Math.sin(time * 0.7) * 0.06, 0.32, walk), Math.sin(time * 2.6) * 0.03);
    this.head.rotation.set(lerp(0.16, 0.05, calm), Math.sin(time * 1.1) * 0.08, Math.sin(time * 1.3) * (0.03 + calm * 0.1));
    this.faces[0].visible = !giant.warm;
    this.faces[1].visible = giant.warm;
    // Both arms go up before a throw and come down with it. A happy giant waves with one.
    const throwing = Math.exp(-giant.sinceThrow * 3.2) * (1 - calm);
    this.arms.forEach((arm, i) => {
      const side = i ? 1 : -1;
      const wave = calm * (i ? 1 : 0.1);
      arm.rotation.x = damp(arm.rotation.x, -0.35 - throwing * 1.7 - wave * 2.6, 12, dt);
      arm.rotation.z = damp(arm.rotation.z, side * (0.1 + Math.sin(time * 1.9 + i) * 0.05) + wave * Math.sin(time * 5) * 0.3, 12, dt);
    });
    const beat = 1 + Math.max(0, Math.sin(time * (3 + warmth * 5))) ** 6 * 0.14 + this.pulse * 0.35;
    this.heart.scale.setScalar(beat);
    this.heartMaterial.color.lerpColors(COLD, WARM, warmth);
    this.glow.value = 0.7 + warmth * 1.5 + this.pulse * 1.5;
    this.light.position.set(this.group.position.x, HEART_Y, this.group.position.z + 10);
    this.light.intensity = 15 + warmth * 60 + this.pulse * 110;
    this.light.color.lerpColors(COLD, WARM, warmth);
  }

  dispose(): void {
    this.group.traverse((object) => object instanceof THREE.Mesh && object.geometry.dispose());
    this.material.dispose();
    this.heartMaterial.dispose();
    this.group.removeFromParent();
  }
}
