import * as THREE from 'three';
import { BEND_GLSL, pointMaterial, shared } from './materials';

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

const PUFFS = 9;

const smokeMaterial = new THREE.ShaderMaterial({
  uniforms: { uBend: shared.bend, uTime: shared.time, uScale: pointScale, uWind: shared.wind },
  vertexShader: /* glsl */ `
    attribute vec2 nature;
    uniform float uTime, uScale, uWind;
    varying float vAlpha;
    ${BEND_GLSL}
    void main() {
      float t = fract(nature.x + uTime * 0.16);
      vec3 place = position + vec3((0.5 + uWind * 0.8) * t * t * 4.0 + sin(uTime + nature.y * 9.0 + t * 5.0) * 0.3 * t, t * 6.5, sin(nature.y * 20.0 + t * 4.0) * 0.4 * t);
      vec4 view = bendView(modelViewMatrix * vec4(place, 1.0));
      gl_Position = projectionMatrix * view;
      gl_PointSize = (0.7 + t * 2.6) * uScale / max(1.0, -view.z);
      vAlpha = smoothstep(0.0, 0.12, t) * (1.0 - t) * 0.3 * smoothstep(4.0, 14.0, -view.z) * smoothstep(190.0, 90.0, -view.z);
    }`,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      gl_FragColor = vec4(vec3(0.62, 0.68, 0.86), smoothstep(1.0, 0.0, d) * vAlpha);
      #include <colorspace_fragment>
    }`,
  transparent: true,
  depthWrite: false,
});

/** Smoke rising from chimneys. Moves in the shader, so it costs nothing per frame. */
export const smokePoints = (chimneys: readonly { x: number; y: number; z: number }[]): THREE.Points => {
  const geometry = new THREE.BufferGeometry();
  const position: number[] = [];
  const nature: number[] = [];
  chimneys.forEach(({ x, y, z }, i) => {
    for (let puff = 0; puff < PUFFS; puff++) {
      position.push(x, y, z);
      nature.push(puff / PUFFS, i * 0.37 + puff * 0.11);
    }
  });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('nature', new THREE.Float32BufferAttribute(nature, 2));
  return new THREE.Points(geometry, smokeMaterial);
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
      // Sparks of one burst start close together. They light up while they spread, or they would flash.
      tint[i * 4 + 3] = data[at + 16]! * (1 - t * t) * Math.min(1, 0.1 + age / 0.16);
    }
    this.positions.needsUpdate = true;
    this.sizes.needsUpdate = true;
    this.tints.needsUpdate = true;
  }

  clear(): void {
    this.data.fill(0);
  }
}
