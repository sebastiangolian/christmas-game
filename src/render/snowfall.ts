import * as THREE from 'three';
import { pointScale } from './points';
import { shared } from './materials';

const BOX = new THREE.Vector3(70, 44, 90);

/** Snow in a box that travels with the camera. Flakes leaving on one side come back on the other. */
export class Snowfall {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly drift = new THREE.Vector3();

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
        uBox: { value: BOX }, uDrift: { value: this.drift }, uAmount: { value: 1 }, uScale: pointScale, uTime: shared.time,
      },
      vertexShader: /* glsl */ `
        attribute vec2 nature;
        uniform vec3 uBox, uDrift;
        uniform float uAmount, uScale, uTime;
        varying float vAlpha;
        void main() {
          vec3 corner = cameraPosition - vec3(uBox.x * 0.5, uBox.y * 0.5, uBox.z - 6.0);
          vec3 wander = vec3(sin(uTime * 0.7 + nature.x * 40.0), 0.0, cos(uTime * 0.6 + nature.x * 30.0)) * 0.7;
          vec3 place = mod(position + uDrift * (0.7 + nature.x * 0.6) + wander - corner, uBox) + corner;
          vec4 view = viewMatrix * vec4(place, 1.0);
          gl_Position = projectionMatrix * view;
          float far = -view.z;
          gl_PointSize = min(26.0, nature.y * uScale / max(1.0, far));
          vAlpha = step(nature.x, uAmount) * smoothstep(1.5, 5.0, far) * smoothstep(84.0, 40.0, far) * 0.85;
          if (vAlpha <= 0.0) gl_PointSize = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), smoothstep(1.0, 0.2, d) * vAlpha);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  update(dt: number, amount: number, fall: number, wind: number): void {
    this.points.material.uniforms.uAmount!.value = amount;
    this.drift.y -= fall * dt;
    this.drift.x += wind * dt;
    // Keeps the numbers small, so the flakes do not start to jump in a long flight.
    if (this.drift.y < -4400) this.drift.y += 4400;
  }
}
