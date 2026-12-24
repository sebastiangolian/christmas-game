import * as THREE from 'three';
import { pointMaterial } from './materials';

/** Pixels per metre at one metre distance; set when the window changes size. */
export const pointScale = { value: 800 };

const material = pointMaterial(pointScale);

export interface Glow {
  x: number;
  y: number;
  z: number;
  size: number;
  color: THREE.Color;
  strength: number;
}

/** Soft light spots that do not move. */
export const glowPoints = (glows: readonly Glow[]): THREE.Points => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(glows.flatMap(({ x, y, z }) => [x, y, z]), 3));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(glows.map(({ size }) => size), 1));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(glows.flatMap(({ color, strength }) => [color.r, color.g, color.b, strength]), 4));
  return new THREE.Points(geometry, material);
};

export interface Spark {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  size: number;
  /** Size at the end relative to the start. */
  grow?: number;
  color: THREE.Color;
  /** Colour at the end; the same when missing. */
  fade?: THREE.Color;
  strength?: number;
  gravity?: number;
  /** Share of speed lost per second. */
  drag?: number;
}

const FLOATS = 17;

/** A fixed pool of moving light spots: stardust, sparkles, fireworks. The oldest is replaced first. */
export class Sparks {
  readonly points: THREE.Points;
  private readonly data: Float32Array;
  private readonly positions: THREE.BufferAttribute;
  private readonly sizes: THREE.BufferAttribute;
  private readonly tints: THREE.BufferAttribute;
  private cursor = 0;

  constructor(private readonly capacity = 1800) {
    this.data = new Float32Array(capacity * FLOATS);
    const geometry = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sizes = new THREE.BufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    this.tints = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('size', this.sizes);
    geometry.setAttribute('tint', this.tints);
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  add(spark: Spark): void {
    const fade = spark.fade ?? spark.color;
    this.data.set(
      [
        spark.x, spark.y, spark.z, spark.vx ?? 0, spark.vy ?? 0, spark.vz ?? 0, 0, spark.life, spark.size, spark.grow ?? 0,
        spark.color.r, spark.color.g, spark.color.b, fade.r, fade.g, fade.b, spark.strength ?? 1,
      ],
      this.cursor * FLOATS,
    );
    this.forces[this.cursor * 2] = spark.gravity ?? 0;
    this.forces[this.cursor * 2 + 1] = spark.drag ?? 0;
    this.cursor = (this.cursor + 1) % this.capacity;
  }

  private readonly forces = new Float32Array(4096 * 2);

  update(dt: number): void {
    const { data, forces } = this;
    const position = this.positions.array as Float32Array;
    const size = this.sizes.array as Float32Array;
    const tint = this.tints.array as Float32Array;
    for (let i = 0; i < this.capacity; i++) {
      const at = i * FLOATS;
      const life = data[at + 7]!;
      if (life <= 0) {
        size[i] = 0;
        continue;
      }
      const age = (data[at + 6]! += dt);
      const t = age / life;
      if (t >= 1) {
        data[at + 7] = 0;
        size[i] = 0;
        continue;
      }
      const slow = Math.exp(-forces[i * 2 + 1]! * dt);
      data[at + 4]! -= forces[i * 2]! * dt;
      for (let axis = 0; axis < 3; axis++) {
        data[at + 3 + axis]! *= slow;
        data[at + axis]! += data[at + 3 + axis]! * dt;
        position[i * 3 + axis] = data[at + axis]!;
        tint[i * 4 + axis] = data[at + 10 + axis]! * (1 - t) + data[at + 13 + axis]! * t;
      }
      size[i] = data[at + 8]! * (1 + (data[at + 9]! - 1) * t);
      tint[i * 4 + 3] = data[at + 16]! * (1 - t * t);
    }
    this.positions.needsUpdate = true;
    this.sizes.needsUpdate = true;
    this.tints.needsUpdate = true;
  }

  clear(): void {
    this.data.fill(0);
  }
}
