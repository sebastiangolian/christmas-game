import * as THREE from 'three';
import { clamp, smoothstep } from '../core/math';
import { Random } from '../core/random';
import { Builder } from './builder';
import { shared, solidMaterial, BEND_GLSL } from './materials';
import type { Land } from '../game/nights';
import { santasHome } from './models/toys';
import { floatingGround } from './models/clouds';
import { fir, present, star, villager } from './models/props';
import { pointScale, type Sparks } from './points';

const HEIGHT = 36;
const RADIUS = 11.5;
const LIGHTS = 900;
const COLORS = ['#ff4b4b', '#ffd34d', '#58e07c', '#5aa8ff', '#ff7ae0', '#ffffff'];

/** Metres between the end of the flight and the tree. */
export const TREE_AHEAD = 62;
/** Radius of the laps that the sleigh flies around the tree. */
export const LAP = 23;
/** Where the Snow Giant stands, seen from the tree: in view next to it, but his arms stay out of the laps. */
export const GIANT_PLACE = { x: -27, z: -32 };

const treeShape = (): THREE.BufferGeometry => {
  const b = new Builder();
  fir(b, HEIGHT, RADIUS * 2.1, 12, ['#062c1c', '#12603a']);
  b.tube(5.5, 6.2, 0.9, { paint: '#7a4a32', at: [0, 0.4, 0] }, 24);
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const [paper, ribbon] = ([['#e2304a', '#ffe27a'], ['#2f9f62', '#fff6ec'], ['#3f7fe8', '#ffd34d'], ['#a650dc', '#b8ffe8']] as const)[i % 4]!;
    const far = 8.5 + (i % 3) * 1.3;
    present(b, [Math.cos(angle) * far, 0.1, Math.sin(angle) * far], 1.2 + (i % 4) * 0.35, paper, ribbon, angle);
  }
  return b.build().geometry;
};

/** The village square at the end of a night, with the tree that shows how well the flight went. */
export class Finale {
  /** Distance of the tree from the start. */
  s = 0;
  readonly group = new THREE.Group();
  /** Seconds since the sleigh arrived; negative before. */
  private clock = -1;
  private share = 0;
  private rating = 0;
  private rockets = 0;
  private readonly tree = solidMaterial({ snow: 0, rim: 0.12, roughness: 0.95 });
  private readonly people = solidMaterial({ snow: 1 });
  private readonly starMesh: THREE.Mesh;
  private readonly starGlow = { value: 0.1 };
  private readonly starMaterial = solidMaterial({ snow: 0, glow: this.starGlow });
  private readonly bulbs: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly crowd: THREE.InstancedMesh[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly places: { x: number; z: number; turn: number; phase: number; mesh: number; slot: number }[] = [];

  /** `glow` belongs to the scene: a light that comes and goes would make every material compile again. */
  constructor(private readonly glow: THREE.PointLight, land: Land = 'hollow') {
    const tree = new THREE.Mesh(treeShape(), this.tree);
    tree.castShadow = tree.receiveShadow = true;
    const b = new Builder();
    star(b, [0, 0, 0], 2.3, '#ffe27a', 2.6);
    this.starMesh = new THREE.Mesh(b.build().geometry, this.starMaterial);
    this.starMesh.position.y = HEIGHT + 1.7;
    this.bulbs = this.makeBulbs();
    this.group.add(tree, this.starMesh, this.bulbs);
    this.addCrowd();
    if (land === 'pole') {
      const home = new Builder();
      santasHome(home);
      const mesh = new THREE.Mesh(home.build().geometry, this.people);
      mesh.position.set(37, -0.2, -24);
      mesh.rotation.y = -0.5;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    if (land === 'clouds') {
      const ground = new Builder();
      floatingGround(ground, 27, Random.for(5));
      const mesh = new THREE.Mesh(ground.build().geometry, this.people);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    for (const mesh of [tree, this.starMesh, this.bulbs]) mesh.frustumCulled = false;
  }

  place(s: number): void {
    this.s = s;
    this.group.position.z = -s;
  }

  start(share: number, rating: number): void {
    this.clock = 0;
    this.share = share;
    this.rating = rating;
    this.rockets = 0;
  }

  /** To the moment when everything is lit. */
  skip(): void {
    this.clock = Math.max(this.clock, 5);
  }

  get running(): boolean {
    return this.clock >= 0;
  }

  /** Path of the sleigh after the arrival: up and around the tree. */
  sleigh(from: { x: number; y: number }, speed: number): { x: number; y: number; z: number; vx: number; vy: number; speed: number; heading: number } {
    const t = this.clock;
    const reach = LAP;
    // Straight on until it is next to the tree, then in circles.
    const straight = TREE_AHEAD / speed;
    const start = smoothstep(0, straight, t);
    if (t < straight) {
      return { x: from.x + (reach - from.x) * start, y: from.y + (17 - from.y) * start, z: -this.s + TREE_AHEAD - speed * t, vx: 9 * (1 - start), vy: 0, speed, heading: 0 };
    }
    const angle = ((t - straight) * speed) / reach;
    return {
      x: Math.cos(angle) * reach, y: 17 + 7 * smoothstep(0, 9, angle) + Math.sin(angle * 0.5) * 1.2, z: -this.s - Math.sin(angle) * reach,
      vx: -13, vy: 0, speed, heading: angle,
    };
  }

  update(time: number, dt: number, sparks: Sparks): void {
    const lit = this.running ? clamp((this.clock - 1.1) / 3.4, 0, 1) * this.share : 0;
    if (this.running) this.clock += dt;
    this.bulbs.material.uniforms.uLit!.value = lit;
    this.glow.color.set('#ffb45e');
    this.glow.position.set(0, 12, 14 - this.s);
    this.glow.intensity = 25 + 30 * lit;
    const top = this.running && this.rating === 3 && this.clock > 4.6;
    this.starGlow.value = top ? 1 : 0.1;
    // Swings to and fro. In a full turn it would be a thin line half of the time.
    this.starMesh.rotation.y = Math.sin(time * 0.9) * 0.7;
    this.starMesh.scale.setScalar(top ? 1.15 + Math.sin(time * 5) * 0.06 : 1);
    const joy = this.running ? smoothstep(1, 3, this.clock) * (0.25 + this.share * 0.75) : 0.15;
    for (const place of this.places) {
      this.dummy.position.set(place.x, Math.abs(Math.sin(time * 5 + place.phase)) * joy * 0.55, place.z);
      this.dummy.rotation.y = place.turn;
      this.dummy.updateMatrix();
      this.crowd[place.mesh]!.setMatrixAt(place.slot, this.dummy.matrix);
    }
    this.crowd.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
    // Fireworks: none, a few, or a sky full of them.
    if (this.running && this.rating > 0 && this.clock > 2.4) {
      this.rockets += dt * [0, 0.7, 1.5, 3][this.rating]!;
      for (; this.rockets > 1; this.rockets--) this.firework(sparks);
    }
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) object.geometry.dispose();
    });
    [this.tree, this.people, this.starMaterial, this.bulbs.material].forEach((material) => material.dispose());
    this.crowd.forEach((mesh) => mesh.dispose());
    this.group.removeFromParent();
  }

  private firework(sparks: Sparks): void {
    const x = (Math.random() - 0.5) * 80;
    const y = 30 + Math.random() * 18;
    const z = -this.s - 12 - Math.random() * 30;
    const hue = Math.random();
    const color = new THREE.Color().setHSL(hue, 0.95, 0.62);
    const fade = new THREE.Color().setHSL((hue + 0.12) % 1, 0.95, 0.5);
    const round = Math.random() < 0.6;
    for (let i = 0; i < 80; i++) {
      const up = 1 - (2 * (i + 0.5)) / 80;
      const angle = i * 2.39996;
      const force = round ? 13 : 7 + (i % 3) * 5;
      const flat = Math.sqrt(1 - up * up);
      sparks.add({
        x, y, z, vx: Math.cos(angle) * flat * force, vy: up * force, vz: Math.sin(angle) * flat * force,
        life: 1.3 + Math.random() * 0.7, size: 1.5, grow: 0.3, color, fade, strength: 1.6, gravity: 4.5, drag: 1.1,
      });
    }
  }

  private makeBulbs(): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const random = Random.for(2412);
    const position: number[] = [];
    const tint: number[] = [];
    const nature: number[] = [];
    const color = new THREE.Color();
    for (let i = 0; i < LIGHTS; i++) {
      // More bulbs at the bottom, where the tree is wide.
      const t = 1 - Math.sqrt(1 - ((i + 0.5) / LIGHTS) * 0.985);
      const angle = i * 2.39996;
      const radius = RADIUS * (1 - t) ** 0.85 * 1.04 + 0.5;
      const y = 4 + t * (HEIGHT - 5);
      position.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      color.set(random.pick(COLORS));
      tint.push(color.r, color.g, color.b);
      nature.push(t, random.next());
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    geometry.setAttribute('nature', new THREE.Float32BufferAttribute(nature, 2));
    const material = new THREE.ShaderMaterial({
      uniforms: { uBend: shared.bend, uTime: shared.time, uScale: pointScale, uLit: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 tint;
        attribute vec2 nature;
        uniform float uTime, uScale, uLit;
        varying vec3 vTint;
        varying float vOn;
        ${BEND_GLSL}
        void main() {
          // The light climbs from the lowest branches to the top.
          vOn = smoothstep(nature.x - 0.02, nature.x + 0.02, uLit * 1.04 - 0.02);
          vTint = tint * (0.75 + 0.25 * sin(uTime * 4.0 + nature.y * 40.0));
          vec4 view = bendView(modelViewMatrix * vec4(position, 1.0));
          gl_Position = projectionMatrix * view;
          gl_PointSize = mix(0.22, 1.25, vOn) * uScale / max(1.0, -view.z);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vTint;
        varying float vOn;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          // A small bright bulb. A wide glow of every bulb together would wash the tree white.
          float light = pow(max(0.0, 1.0 - d), 4.0) * 0.4 + smoothstep(0.36, 0.2, d) * 1.15;
          gl_FragColor = vec4(mix(vec3(0.16, 0.18, 0.26) * step(d, 0.8), vTint * light * 1.25, vOn), 1.0);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Points(geometry, material);
  }

  private addCrowd(): void {
    const random = Random.for(77);
    const looks = [0, 1, 2, 3, 4];
    const count = 90;
    const perLook = count / looks.length;
    looks.forEach((look) => {
      const shape = new Builder();
      // The crowd looks at the tree.
      villager(shape, look, [0, 0, 0], Math.PI, 1, look % 2 === 0);
      const mesh = new THREE.InstancedMesh(shape.build().geometry, this.people, perLook);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      this.crowd.push(mesh);
      this.group.add(mesh);
    });
    for (let i = 0; i < count; i++) {
      // A half circle around the tree, open towards the arriving sleigh.
      const angle = random.range(-0.25, Math.PI + 0.25);
      const far = random.range(14, 21);
      this.places.push({
        x: Math.cos(angle) * far, z: Math.sin(angle) * far, turn: Math.atan2(Math.cos(angle), Math.sin(angle)),
        phase: random.range(0, 6), mesh: i % looks.length, slot: Math.floor(i / looks.length),
      });
    }
  }
}
