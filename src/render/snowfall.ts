import * as THREE from 'three';
import { pointScale } from './points';
import { shared } from './materials';

/** The strongest snowfall of all lands; `amount` 1 is a usual one. */
export const MOST_SNOW = 2.4;

const BOX = new THREE.Vector3(70, 44, 90);

/** Snow in a box that travels with the camera. Flakes leaving on one side come back on the other. */
export class Snowfall {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly drift = new THREE.Vector3();
  private readonly back = { value: 6 };

  constructor(count: number) {
    const geometry = new THREE.BufferGeometry();
    const position = new Float32Array(count * 3);
    const nature = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      position.set([Math.random() * BOX.x, Math.random() * BOX.y, Math.random() * BOX.z], i * 3);
      nature.set([Math.random(), 0.05 + Math.random() ** 3 * 0.13], i * 2);
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('nature', new THREE.BufferAttribute(nature, 2));
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uBox: { value: BOX }, uDrift: { value: this.drift }, uAmount: { value: 1 }, uStreak: { value: new THREE.Vector3(0, -1, 0) }, uBack: this.back, uScale: pointScale, uTime: shared.time, uSugar: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec2 nature;
        uniform vec3 uBox, uDrift;
        uniform float uAmount, uScale, uTime, uBack;
        // Direction on the picture, and how much a fast flake is drawn out along it.
        uniform vec3 uStreak;
        varying float vAlpha;
        varying float vNature;
        void main() {
          vNature = nature.x;
          vec3 corner = cameraPosition - vec3(uBox.x * 0.5, uBox.y * 0.5, uBox.z - uBack);
          vec3 wander = vec3(sin(uTime * 0.7 + nature.x * 40.0), 0.0, cos(uTime * 0.6 + nature.x * 30.0)) * 0.7;
          vec3 place = mod(position + uDrift * (0.7 + nature.x * 0.6) + wander - corner, uBox) + corner;
          vec4 view = viewMatrix * vec4(place, 1.0);
          gl_Position = projectionMatrix * view;
          float far = -view.z;
          gl_PointSize = min(26.0 + uStreak.z * 50.0, nature.y * uScale / max(1.0, far) * (1.0 + uStreak.z * 3.5));
          vAlpha = step(nature.x, uAmount) * smoothstep(1.5, 5.0, far) * smoothstep(84.0, 40.0, far) * 0.85;
          if (vAlpha <= 0.0) gl_PointSize = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uStreak;
        uniform float uSugar;
        varying float vAlpha;
        varying float vNature;
        void main() {
          vec2 spot = (gl_PointCoord - 0.5) * 2.0;
          spot = vec2(dot(spot, uStreak.xy), dot(spot, vec2(-uStreak.y, uStreak.x)) * (1.0 + uStreak.z * 3.5));
          float d = length(spot);
          vec3 sugar = 0.62 + 0.38 * cos(6.283 * (vNature * 9.0 + vec3(0.0, 0.33, 0.67)));
          gl_FragColor = vec4(mix(vec3(0.95, 0.97, 1.0), sugar, uSugar), smoothstep(1.0, 0.2, d) * vAlpha);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  /** A camera that looks around needs snow on all sides, not only in front. */
  set around(on: boolean) {
    this.back.value = on ? BOX.z / 2 : 6;
  }

  update(dt: number, amount: number, fall: number, wind: number, sugar = 0): void {
    const { uniforms } = this.points.material;
    uniforms.uSugar!.value = sugar;
    uniforms.uAmount!.value = amount / MOST_SNOW;
    // The y axis of a point sprite goes down.
    const speed = Math.hypot(wind, fall);
    uniforms.uStreak!.value.set(wind / speed, fall / speed, Math.min(1, Math.max(0, (speed - 5) / 12)));
    this.drift.y -= fall * dt;
    this.drift.x += wind * dt;
    // Keeps the numbers small, so the flakes do not start to jump in a long flight.
    if (this.drift.y < -4400) this.drift.y += 4400;
    if (this.drift.x > 7000) this.drift.x -= 7000;
  }
}
