import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, smoothstep } from '../core/math';
import { SLEIGHS } from '../game/sleighs';
import type { Team } from '../game/teams';
import type { Flight } from '../game/flight';
import type { Trace } from '../game/trace';
import { shared, BEND_GLSL } from './materials';
import { buildSleigh, buildTeam, HIPS, PLACES } from './models/sleigh';

const VERTEX = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vView;
varying float vAlong;
${BEND_GLSL}
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalMatrix * normal;
  vView = -view.xyz;
  vAlong = position.z;
  gl_Position = projectionMatrix * bendView(view);
}`;

/** The sleigh of an earlier flight, made of light. It flies beside the player and shows where it was at this place. */
export class Ghost {
  readonly group = new THREE.Group();
  private readonly geometry: THREE.BufferGeometry;
  private readonly show = { value: 0 };
  private readonly materials: THREE.ShaderMaterial[];
  private lean = 0;
  private lastX: number | null = null;

  constructor(private readonly trace: Trace, team: Team) {
    const { body, santa } = buildSleigh(SLEIGHS[0]);
    const { animal, leader, leg } = buildTeam(team.id);
    const parts = [body.clone(), santa.clone().translate(0, 0, 0.12)];
    PLACES.forEach(([x, z], i) => {
      const place = (geometry: THREE.BufferGeometry, at: readonly [number, number, number], swing = 0) =>
        parts.push(geometry.clone().rotateX(swing).translate(...at).scale(0.86, 0.86, 0.86).translate(x, -0.1, z));
      place(i === PLACES.length - 1 ? leader : animal, [0, 0, 0]);
      HIPS.forEach((hip, n) => place(leg, hip, (n < 2 ? -0.7 : 0.7) * ((i + n) % 2 ? 1 : 0.5)));
    });
    for (const part of parts) for (const name of Object.keys(part.attributes)) if (name !== 'position' && name !== 'normal') part.deleteAttribute(name);
    this.geometry = mergeGeometries(parts);
    for (const geometry of [...parts, body, santa, animal, leader, leg]) geometry.dispose();
    const uniforms = { uBend: shared.bend, uTime: shared.time, uShow: this.show };
    // First only the depth, so that nobody sees the seats through the back.
    const depth = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false, transparent: true });
    const light = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vView;
        varying float vAlong;
        uniform float uTime;
        uniform float uShow;
        void main() {
          float edge = pow(1.0 - clamp(dot(normalize(vNormalView), normalize(vView)), 0.0, 1.0), 1.6);
          float wave = 0.5 + 0.5 * sin(vAlong * 1.3 + uTime * 3.0);
          vec3 color = mix(vec3(0.16, 0.5, 0.95), vec3(0.82, 1.0, 1.0), edge * (0.75 + 0.25 * wave));
          gl_FragColor = vec4(color, uShow * (0.22 + 0.6 * edge));
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    });
    this.materials = [depth, light];
    this.materials.forEach((material, i) => {
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.renderOrder = i - 2;
      this.group.add(mesh);
    });
    this.group.scale.setScalar(0.78);
  }

  update(flight: Flight, time: number, dt: number): void {
    const at = this.trace.at(flight.s);
    const { group, show } = this;
    const wanted = !at || flight.phase !== 'flying' || flight.s < 60
      ? 0
      // On the same line it would only hide the own sleigh and the ring.
      : smoothstep(3, 5.5, Math.hypot(at.x - flight.x, (at.y - flight.y) * 1.3));
    show.value = damp(show.value, wanted, 8, dt);
    group.visible = show.value > 0.01;
    if (!at) return;
    const speed = dt > 0 && this.lastX !== null ? (at.x - this.lastX) / dt : 0;
    this.lastX = at.x;
    this.lean = damp(this.lean, clamp(speed / 19, -1, 1), 6, dt);
    group.position.set(at.x, at.y + Math.sin(time * 2.3 + 1) * 0.14, -flight.s);
    group.rotation.set(Math.sin(time * 5) * 0.012, -this.lean * 0.3, -this.lean * 0.42, 'YXZ');
  }

  dispose(): void {
    this.geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.group.removeFromParent();
  }
}
