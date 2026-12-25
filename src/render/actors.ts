import * as THREE from 'three';
import { smoothstep } from '../core/math';
import { Random } from '../core/random';
import { CHUNK, FEAST, isMiddle, xOf, type Hazard, type Pickup, type PickupKind, type Star, type Target } from '../game/course';
import type { Aim } from '../game/events';
import { crossing, type Flight } from '../game/flight';
import { WAGONS } from '../game/express';
import { trackEnd } from '../game/track';
import { geeseAt, geyserHeight, hazardPosition, jackHeight, planeAt, rocketAt, thunderAt, isForBigOnes } from '../game/hazards';
import { landAt, type HazardKind, type Land } from '../game/nights';
import { Builder } from './builder';
import { LANDS } from './lands';
import { BEND_GLSL, shared, solidMaterial, plainMaterial } from './materials';
import { buildBuoy, buildHazard, SPRING } from './models/hazards';
import { star, wreathRing } from './models/props';
import { buildJelly } from './models/sweets';
import { buildPresent } from './models/sleigh';

const MAX_STARS = 140;
const MAX_DARES = 25;
const PAPERS = [['#e2304a', '#ffe27a'], ['#2f9f62', '#fff6ec'], ['#3f7fe8', '#ffd34d'], ['#a650dc', '#b8ffe8'], ['#ff8a3c', '#fff6ec']] as const;

const starShape = (): THREE.BufferGeometry => {
  const b = new Builder();
  star(b, [0, 0, 0], 0.62, '#ffd85e', 0.9);
  return b.build().geometry;
};

/** Larger, blue and with a white heart: they mean something else, and not only by their colour. */
const dareShape = (): THREE.BufferGeometry => {
  const b = new Builder();
  star(b, [0, 0, 0], 1, '#0b62ff', 0.75);
  star(b, [0, 0, 0.16], 0.4, '#e8f6ff', 1.1);
  star(b, [0, 0, -0.16], 0.4, '#e8f6ff', 1.1);
  return b.build().geometry;
};

const pickupShape = (kind: PickupKind): THREE.BufferGeometry => {
  const b = new Builder();
  if (kind === 'cocoa') {
    b.tube(0.72, 0.6, 1.2, { paint: ['#b01e30', '#ef4055'], glow: 0.15 }, 18);
    b.tube(0.62, 0.62, 0.1, { paint: '#6b3a22', at: [0, 0.6, 0] }, 16);
    b.ring(0.36, 0.1, { paint: '#ef4055', at: [0.78, 0, 0], glow: 0.15 }, 14);
    for (const [x, z] of [[-0.2, 0.1], [0.22, -0.12], [0.05, 0.3]] as const) b.block(0.3, 0.24, 0.3, 0.07, { paint: '#fff8ee', at: [x, 0.74, z] });
    b.box(0.5, 0.5, 0.1, { paint: '#fff8ee', at: [0, 0, 0.66], turn: [0, 0, Math.PI / 4], glow: 0.4 });
  } else if (kind === 'magnet') {
    for (const side of [-1, 1]) {
      b.box(0.42, 0.75, 0.42, { paint: '#e2304a', at: [side * 0.6, 0.1, 0], glow: 0.3 });
      b.box(0.44, 0.36, 0.44, { paint: '#f4f7ff', at: [side * 0.6, 0.62, 0], glow: 0.5 });
    }
    b.add(new THREE.TorusGeometry(0.6, 0.21, 8, 16, Math.PI), { paint: '#e2304a', at: [0, -0.26, 0], turn: [0, 0, Math.PI], glow: 0.3 });
  } else {
    b.ball(0.62, { paint: '#fff3b0', glow: 2 }, 14);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      b.tube(0.02, 0.26, 2.1, { paint: ['#ffb13c', '#ff5fa8'], at: [Math.cos(angle) * 0.28, 0.9 + (i % 2) * 0.2, Math.sin(angle) * 0.28], glow: 1.3 }, 6);
    }
  }
  return b.build().geometry;
};

/** Column of light over a marked chimney. Rises from the chimney, brighter at the bottom. */
const beamMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uBend: shared.bend, uTime: shared.time, uColor: { value: new THREE.Color() }, uPower: { value: 1 }, uCover: { value: 0 } },
    vertexShader: `varying vec2 vUv;\n${BEND_GLSL}\nvoid main() { vUv = uv; gl_Position = projectionMatrix * bendView(modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uPower, uCover;
      uniform vec3 uColor;
      void main() {
        // Rings of white light climb up: whoever does not see red or green still sees them against the snow.
        float ring = smoothstep(0.55, 0.95, sin(vUv.y * 24.0 - uTime * 5.0));
        float light = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.5) * (0.85 + 0.5 * ring) * uPower;
        // Light on a ground that is bright already shows nothing. There the column hides a part of the ground.
        gl_FragColor = vec4(mix(uColor, vec3(1.0), ring * 0.55) * light, min(light * uCover, 1.0));
      }`,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

/** Ring that shows where a present would land. Drawn over everything, so the reindeer never hide it. */
const aimMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uBend: shared.bend, uTime: shared.time, uColor: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uLock: { value: 0 } },
    vertexShader: `varying vec2 vUv;\n${BEND_GLSL}\nvoid main() { vUv = uv; gl_Position = projectionMatrix * bendView(modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uLock;
      uniform vec3 uColor, uEdge;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        float angle = atan(p.y, p.x) + uTime * mix(0.7, 3.5, uLock);
        float dashes = mix(smoothstep(-0.1, 0.1, sin(angle * 6.0)), 1.0, uLock);
        float ring = smoothstep(0.115, 0.075, abs(d - 0.82)) * dashes;
        float dot = smoothstep(0.2, 0.15, d);
        // An edge all around keeps it readable on every ground.
        float around = mix(smoothstep(-0.55, -0.2, sin(angle * 6.0)), 1.0, uLock);
        float edge = max(smoothstep(0.18, 0.11, abs(d - 0.82)) * around, smoothstep(0.34, 0.22, d)) * 0.8;
        // On target the ring also gets a cross, so the change does not depend on colour.
        float cross = uLock * smoothstep(0.06, 0.03, min(abs(p.x), abs(p.y))) * step(0.3, d) * step(d, 0.72);
        float alpha = max(max(ring, dot), cross) + smoothstep(0.9, 0.0, d) * 0.16;
        float cover = max(alpha, edge) * step(d, 1.0);
        gl_FragColor = vec4(mix(uEdge, uColor, clamp(alpha / max(cover, 0.001), 0.0, 1.0)), cover);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

/** Warns where a snowball will pass: a red ring that closes, with an exclamation mark. */
const warnMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uBend: shared.bend, uTime: shared.time, uNear: { value: 0 } },
    vertexShader: `varying vec2 vUv;\n${BEND_GLSL}\nvoid main() { vUv = uv; gl_Position = projectionMatrix * bendView(modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uNear;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        float radius = mix(0.86, 0.5, uNear);
        float ring = smoothstep(0.085, 0.05, abs(d - radius));
        float mark = smoothstep(0.08, 0.05, abs(p.x)) * step(-0.08, p.y) * step(p.y, 0.32) + smoothstep(0.1, 0.07, length(p - vec2(0.0, -0.22)));
        float shape = max(ring, min(1.0, mark));
        float edge = max(smoothstep(0.16, 0.06, abs(d - radius)), smoothstep(0.2, 0.1, abs(p.x)) * step(-0.38, p.y) * step(p.y, 0.4));
        float blink = 0.8 + 0.2 * sin(uTime * 22.0);
        float cover = max(shape, edge * 0.55) * smoothstep(0.0, 0.12, uNear);
        gl_FragColor = vec4(mix(vec3(0.16, 0.0, 0.04), vec3(1.0, 0.13, 0.2) * blink * 1.5, shape), cover);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

/** Seconds before a snowball arrives that the warning shows. */
const WARN_TIME = 1.7;

const GREEN = new THREE.Color('#5dffa0');
const GOLD = new THREE.Color('#ffc53a');
/** Light over the open cars of the express. */
const EXPRESS = new THREE.Color('#59c8ff');
const FEASTING = new THREE.Color('#8f6bff');
const WHITE = new THREE.Color('#ffffff');
const INK = new THREE.Color(0.02, 0.04, 0.16);
/** Lands with a ground as bright as the ring. */
const BRIGHT: ReadonlySet<Land> = new Set(['clouds', 'candy', 'pole']);

class Pool<T extends THREE.Object3D> {
  private readonly items: T[] = [];
  private used = 0;

  constructor(private readonly make: () => T, private readonly parent: THREE.Object3D) {}

  begin(): void {
    this.used = 0;
  }

  take(): T {
    let item = this.items[this.used];
    if (!item) {
      item = this.make();
      this.items.push(item);
      this.parent.add(item);
    }
    this.used++;
    item.visible = true;
    return item;
  }

  /** Makes the first one now, so its material is compiled before the flight and not in the middle of it. */
  prepare(): void {
    this.take();
    this.end();
  }

  end(): void {
    for (let i = this.used; i < this.items.length; i++) this.items[i]!.visible = false;
  }
}

interface Beam extends THREE.Group {
  userData: { material: THREE.ShaderMaterial; gift: THREE.Mesh; more: THREE.Mesh[]; crest: THREE.Mesh };
}

/** Everything in a flight that moves or can be collected. Reads the flight every frame. */
export class Actors {
  readonly group = new THREE.Group();
  private readonly material = solidMaterial({ snow: 0, roughness: 0.4, rim: 0.7 });
  private readonly snowy = solidMaterial({ snow: 1, dissolves: true });
  private readonly wet = solidMaterial({ snow: 0, roughness: 0.22, dissolves: true, fade: [10, 15] });
  private readonly stars: THREE.InstancedMesh;
  private readonly dares: THREE.InstancedMesh;
  private readonly hazards = new Map<HazardKind, Pool<THREE.Mesh>>();
  private readonly jellies: Pool<THREE.Mesh>;
  private readonly buoys: Record<'dark' | 'lit', Pool<THREE.Mesh>>;
  /** The pools geysers rise from. */
  private readonly puddles: Pool<THREE.Mesh>;
  private readonly boxes: Pool<THREE.Mesh>;
  private readonly springs: Pool<THREE.Mesh>;
  private readonly bolts: Pool<THREE.Mesh>;
  private readonly wings: Pool<THREE.Mesh>;
  private readonly launchers: Pool<THREE.Mesh>;
  private readonly sights: Pool<THREE.Mesh>;
  private readonly trails: Pool<THREE.Mesh>;
  /** The last start of every rocket that has opened. */
  private readonly opened = new Map<number, number>();
  /** Called when a rocket opens over the way. */
  onRocket: (x: number, y: number, s: number) => void = () => undefined;
  private readonly pickups = new Map<PickupKind, Pool<THREE.Mesh>>();
  private readonly presents: Pool<THREE.Mesh>[];
  /** For the star of the tree. */
  private readonly lastPresent: Pool<THREE.Mesh>;
  private readonly snowballs: Pool<THREE.Group>;
  private readonly warnings: Pool<THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>>;
  private readonly wreaths: Pool<THREE.Mesh>;
  /** The ground is as bright as the lights over the chimneys. */
  private bright = false;
  private readonly beams: Pool<Beam>;
  private readonly ring: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly dummy = new THREE.Object3D();
  private lock = 0;
  private readonly wish = new THREE.Color();

  constructor() {
    this.stars = new THREE.InstancedMesh(starShape(), this.material, MAX_STARS);
    this.stars.frustumCulled = false;
    this.dares = new THREE.InstancedMesh(dareShape(), this.material, MAX_DARES);
    this.dares.frustumCulled = false;
    this.group.add(this.stars, this.dares);
    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true) => () => {
      const result = new THREE.Mesh(geometry, material);
      result.castShadow = shadow;
      result.frustumCulled = false;
      return result;
    };
    for (const kind of ['cloud', 'balloon', 'pine', 'tower', 'snowman', 'arch', 'lollipop', 'geyser', 'thunder', 'geese', 'jack', 'plane', 'rocket', 'lanternsHigh', 'lanternsLow', 'bankHigh', 'bankLow'] as const) {
      this.hazards.set(kind, new Pool(mesh(buildHazard(kind === 'geese' ? 'goose' : kind).geometry, kind === 'geyser' ? this.wet : this.snowy), this.group));
    }
    this.puddles = new Pool(mesh(buildHazard('puddle').geometry, this.snowy), this.group);
    this.jellies = new Pool(mesh(buildJelly().geometry, this.wet), this.group);
    this.buoys = { dark: new Pool(mesh(buildBuoy(false).geometry, this.snowy), this.group), lit: new Pool(mesh(buildBuoy(true).geometry, this.snowy), this.group) };
    this.boxes = new Pool(mesh(buildHazard('box').geometry, this.snowy), this.group);
    this.springs = new Pool(mesh(buildHazard('spring').geometry, this.snowy), this.group);
    this.bolts = new Pool(mesh(buildHazard('bolt').geometry, this.material, false), this.group);
    this.launchers = new Pool(mesh(buildHazard('launcher').geometry, this.snowy), this.group);
    this.sights = new Pool(mesh(buildHazard('sight').geometry, this.material, false), this.group);
    this.trails = new Pool(mesh(buildHazard('trail').geometry, this.material, false), this.group);
    this.wings = new Pool(mesh(buildHazard('wing').geometry, this.material), this.group);
    for (const kind of ['cocoa', 'magnet', 'comet'] as const) {
      this.pickups.set(kind, new Pool(mesh(pickupShape(kind), this.material, false), this.group));
    }
    this.lastPresent = new Pool(mesh(buildPresent('#ffcf3f', '#e2304a'), this.material), this.group);
    this.presents = PAPERS.map(([paper, ribbon]) => new Pool(mesh(buildPresent(paper, ribbon), this.material), this.group));
    const ballShape = new Builder().ball(0.75, { paint: ['#7fb4ff', '#ffffff'], glow: 0.25 }, 14).build().geometry;
    // A dark outline, because white snow flies over white snow.
    const outline = plainMaterial('#0d1838', THREE.BackSide);
    this.snowballs = new Pool(() => {
      const ball = new THREE.Group();
      const shell = new THREE.Mesh(ballShape, outline);
      shell.scale.setScalar(1.24);
      ball.add(new THREE.Mesh(ballShape, this.material), shell);
      ball.children.forEach((part) => (part.frustumCulled = false));
      return ball;
    }, this.group);
    this.warnings = new Pool(() => {
      const warning = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), warnMaterial());
      warning.renderOrder = 11;
      warning.frustumCulled = false;
      return warning;
    }, this.group);
    const ringShape = new Builder();
    wreathRing(ringShape);
    this.wreaths = new Pool(mesh(ringShape.build().geometry, this.snowy), this.group);
    const column = new THREE.CylinderGeometry(1.25, 0.7, 11, 18, 1, true).translate(0, 5.5, 0);
    const gift = buildPresent('#e2304a', '#ffe27a');
    // Golden chimneys are known by their star, not only by a colour.
    const crestShape = new Builder();
    star(crestShape, [0, 0, 0], 0.62, '#ffe27a', 2.2);
    const crest = crestShape.build().geometry;
    this.beams = new Pool<Beam>(() => {
      const beam = new THREE.Group() as unknown as Beam;
      const material = beamMaterial();
      const light = new THREE.Mesh(column, material);
      const icon = new THREE.Mesh(gift, this.material);
      const top = new THREE.Mesh(crest, this.material);
      light.frustumCulled = icon.frustumCulled = top.frustumCulled = false;
      light.renderOrder = 3;
      const more = [1, 2].map(() => new THREE.Mesh(gift, this.material));
      for (const mesh of more) mesh.frustumCulled = false;
      beam.add(light, icon, top, ...more);
      beam.userData = { material, gift: icon, more, crest: top };
      return beam;
    }, this.group);
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2), aimMaterial());
    this.ring.renderOrder = 10;
    this.ring.frustumCulled = false;
    this.group.add(this.ring);
    [this.snowballs, this.warnings, this.beams, this.wreaths].forEach((pool) => pool.prepare());
  }

  /** In a race of two: the other sleigh, and whether this is the half that is seen in a mirror. The chimneys in the middle are drawn once. */
  partner: { flight: Flight; isSecond: boolean } | null = null;

  /** `closeUp`: the camera is next to the sleigh, where a wreath would hide it. `plain`: a picture without the marks that help to aim. */
  update(flight: Flight, time: number, dt: number, showAim: boolean, closeUp = false, plain = false): void {
    const from = Math.max(0, Math.floor((flight.s - 25) / CHUNK));
    const to = Math.floor((flight.s + 260) / CHUNK);
    const pools = [...this.hazards.values(), this.jellies, this.buoys.dark, this.buoys.lit, this.puddles, this.boxes, this.springs, this.bolts, this.wings, this.launchers, this.sights, this.trails, ...this.pickups.values(), ...this.presents, this.lastPresent, this.snowballs, this.beams, this.wreaths, this.warnings];
    pools.forEach((pool) => pool.begin());
    this.wish.set(LANDS[landAt(flight.night, flight.s).land].beam);
    this.bright = BRIGHT.has(landAt(flight.night, flight.s).land);
    let count = 0;
    let dares = 0;
    // The snowy square with the tree lies behind the finish. Nothing of the course belongs there.
    const inside = ({ s }: { s: number }): boolean => s <= flight.finish;
    for (let index = from; index <= to; index++) {
      const chunk = flight.course.chunk(index);
      for (const item of chunk.stars.filter(inside)) {
        if (count >= MAX_STARS || item.s < flight.s - (plain ? 40 : 12) || flight.takenStars.has(item.id) || (closeUp && item.s - flight.s > -4 && item.s - flight.s < 14)) continue;
        this.placeStar(count++, item, time);
      }
      for (const { id, kind, x, s } of chunk.spots) {
        if (s < flight.s - 10) continue;
        if (kind === 'buoy') {
          this.buoys[flight.lit.has(id) ? 'lit' : 'dark'].take().position.set(x, 0, -s);
          continue;
        }
        const jelly = this.jellies.take();
        const age = flight.time - (flight.bounced.get(id) ?? -Infinity);
        // Pressed flat, and then it wobbles until it stands still.
        const squash = age < 3 ? -0.45 * Math.exp(-age * 2.6) * Math.cos(age * 15) : Math.sin(flight.time * 3 + id) * 0.025;
        jelly.position.set(x, -0.2, -s);
        jelly.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);
      }
      if (flight.showsDares && !closeUp) {
        for (const { id, stars } of chunk.dares) {
          for (const item of stars) if (dares < MAX_DARES && item.s > flight.s - 12 && !flight.dared.get(id)?.has(item.id)) this.placeStar(dares++, item, time, this.dares);
        }
      }
      for (const hazard of chunk.hazards.filter(inside)) if (!flight.smashedHazards.has(hazard.id)) this.placeHazard(hazard, flight);
      for (const wreath of chunk.wreaths.filter(inside)) {
        const ahead = wreath.s - flight.s;
        // It dissolves on its way to the camera, which is right behind the sleigh. In a race of two the camera is further back, and there it would cover everything.
        if (ahead < (this.partner ? -3 : -10) || ahead > 230 || (closeUp && ahead < 40)) continue;
        const mesh = this.wreaths.take();
        mesh.position.set(wreath.x, wreath.y, -wreath.s);
        mesh.rotation.z = Math.sin(time * 1.4 + wreath.id) * 0.08;
        mesh.scale.setScalar(ahead < 0 ? 1 - ahead * 0.08 : 1);
      }
      for (const pickup of chunk.pickups.filter(inside)) {
        // A comet right in front of the camera of the workshop would turn the whole picture white.
        if (!flight.takenPickups.has(pickup.id) && !(closeUp && pickup.s - flight.s < 40)) this.placePickup(pickup, time);
      }
    }
    this.stars.count = count;
    this.stars.instanceMatrix.needsUpdate = true;
    this.dares.count = dares;
    this.dares.instanceMatrix.needsUpdate = true;
    for (const present of flight.presents) {
      const mesh = (present.crown === null ? this.presents[present.id % this.presents.length]! : this.lastPresent).take();
      mesh.position.set(present.x, present.y, -present.s);
      mesh.rotation.set(present.age * 5, present.age * 3 + present.id, present.age * 2);
      mesh.scale.setScalar(present.crown === null ? 1.15 : 2);
    }
    for (const ball of flight.snowballs) {
      const mesh = this.snowballs.take();
      mesh.position.set(ball.x, ball.y, -ball.s);
      mesh.rotation.x = -time * 9;
      const { eta, x, y } = crossing(ball, flight);
      // Nothing can hurt the sleigh during a comet.
      if (eta <= 0 || eta > WARN_TIME || flight.phase !== 'flying' || flight.comet > eta) continue;
      const warning = this.warnings.take();
      // In front of the reindeer, on the line the snowball will take.
      warning.position.set(x, y, -flight.s - 9);
      warning.material.uniforms.uNear!.value = 1 - eta / WARN_TIME;
    }
    for (const house of flight.course.targetsUpTo(flight.s + 230)) {
      const target = house.target!;
      // Where many live, the light stays until the last present is thrown.
      const more = flight.isFeasting(target) ? flight.roomFor(target) : 0;
      if (target.s < flight.s - 6 || !inside(target) || (flight.deliveredIds.has(target.id) && !more)) continue;
      if (target.s >= flight.s + 230) continue;
      const present = more ? undefined : flight.presents.find((item) => item.target === target);
      const { partner } = this;
      if (partner?.isSecond && isMiddle(target.id) && !present) continue;
      const isWanted = flight.aim.target === target || (partner !== null && isMiddle(target.id) && partner.flight.aim.target?.id === target.id);
      // A thrown present is as good as delivered. Back to red would look like a miss.
      this.placeBeam(target.drift ? { ...target, x: xOf(target, flight.s) } : target, present !== undefined || isWanted, time, target.s - flight.s, present ? present.age / present.fallTime : null, target.gold ? GOLD : target.feast ? FEASTING : this.wish, 1, target.feast ? more || FEAST.presents : 1);
    }
    const { express } = flight;
    if (express?.inView(flight.s) && flight.phase === 'flying') {
      for (const index of WAGONS) {
        const { x, y, s } = express.car(index);
        const ahead = s - flight.s;
        if (express.loaded.has(index) || ahead < -4 || ahead > 120 || s < 4 || s > trackEnd(flight.night) - 6) continue;
        const present = flight.presents.find((item) => item.wagon?.index === index && item.wagon.trip === express.trip);
        // A lower light than over a chimney: a chance, not a duty.
        this.placeBeam({ id: index, x, y, s, gold: false }, present !== undefined || flight.aim.wagon === index, time, ahead, present ? present.age / present.fallTime : null, EXPRESS, 0.55);
      }
    }
    if (plain) [this.beams, this.warnings].forEach((pool) => pool.begin());
    pools.forEach((pool) => pool.end());
    // After the last present there is nothing left to aim at.
    const isOver = flight.crown !== null && ['thrown', 'hit', 'missed'].includes(flight.crown.state);
    this.placeAim(flight.aim, dt, showAim && !plain && !isOver && flight.phase === 'flying');
  }

  dispose(): void {
    const seen = new Set<{ dispose(): void }>([this.material, this.snowy, this.wet]);
    this.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      seen.add(object.geometry);
      seen.add(object.material as THREE.Material);
    });
    seen.forEach((thing) => thing.dispose());
    this.stars.dispose();
    this.dares.dispose();
    this.group.removeFromParent();
  }

  private placeStar(slot: number, item: Star, time: number, mesh = this.stars): void {
    this.dummy.position.set(item.x, item.y + Math.sin(time * 2.4 + item.s * 0.3) * 0.12, -item.s);
    this.dummy.rotation.set(0, Math.sin(time * 1.8 + item.s * 0.12) * 0.9, 0);
    this.dummy.scale.setScalar(1);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(slot, this.dummy.matrix);
  }

  private placeHazard(hazard: Hazard, flight: Flight): void {
    if (flight.rules.calm && isForBigOnes(hazard)) return;
    // Behind the sleigh it could only hide the view.
    if (hazard.s < flight.s - (hazard.kind === 'arch' ? 14 : 8)) return;
    if (hazard.kind === 'geese') return this.placeGeese(hazard, flight.time);
    const mesh = this.hazards.get(hazard.kind)!.take();
    const at = hazardPosition(hazard, flight.time);
    const floats = hazard.kind === 'cloud' || hazard.kind === 'balloon' || hazard.kind === 'lollipop' || hazard.kind === 'thunder';
    mesh.position.set(at.x, floats ? at.y : -0.2, -hazard.s);
    mesh.scale.setScalar(hazard.kind === 'pine' ? hazard.y / 17 : 1);
    if (hazard.kind === 'plane') {
      const { x, y, s, angle } = planeAt(hazard, flight.time);
      mesh.position.set(x, y, -s);
      // Along the circle, leaning into it.
      mesh.rotation.set(0, angle, 0.45, 'YXZ');
    }
    if (hazard.kind === 'jack') {
      const height = jackHeight(hazard, flight.time);
      const lean = Math.sin(flight.time * 3 + hazard.phase) * 0.05;
      const lid = 1.6;
      mesh.position.set(at.x - lean * height, Math.max(height, -1) + (height < 1 ? -1.8 : 0), -hazard.s);
      mesh.rotation.set(0, Math.sin(flight.time * 2) * 0.3, lean);
      this.boxes.take().position.set(at.x, -0.1, -hazard.s);
      if (height > 1) {
        const spring = this.springs.take();
        spring.position.set(at.x, lid, -hazard.s);
        spring.rotation.z = lean;
        spring.scale.set(1, (height + 0.6 - lid) / SPRING, 1);
      }
    }
    if (hazard.kind === 'rocket') {
      const { warn, height, fading, cycle } = rocketAt(hazard, flight.time);
      this.launchers.take().position.set(at.x, -0.1, -hazard.s);
      // It trembles while the fuse burns, and a thin line shows its way.
      mesh.position.set(at.x + Math.sin(flight.time * 60) * warn * 0.1, 1 + height, -hazard.s);
      mesh.visible = height < 26.9;
      if (warn > 0.1) {
        const sight = this.sights.take();
        sight.position.set(at.x, 1.2, -hazard.s);
        sight.scale.set(0.04 + warn * 0.06, 26, 0.04 + warn * 0.06);
      } else if (height > 1 && fading < 1) {
        const trail = this.trails.take();
        trail.position.set(at.x, 1.2, -hazard.s);
        trail.rotation.y = flight.time * 3;
        // It spreads and goes out.
        trail.scale.set(1 + fading, height / 27, 1 + fading);
        trail.visible = fading < 0.7;
      }
      if (height > 26.5 && this.opened.get(hazard.id) !== cycle) {
        this.opened.set(hazard.id, cycle);
        this.onRocket(at.x, 29, hazard.s);
      }
    }
    if (hazard.kind === 'thunder') {
      const { warn, strike } = thunderAt(hazard, flight.time);
      // It trembles, and a thin line shows where the lightning will be.
      mesh.position.x += Math.sin(flight.time * 70) * warn * 0.14;
      mesh.scale.setScalar(1 + warn * 0.1);
      if (strike || warn > 0.15) {
        const bolt = this.bolts.take();
        bolt.position.set(at.x, at.y, -hazard.s);
        // Steady on purpose: flickering light is dangerous for some people.
        const wide = strike ? 1.1 : 0.08 + warn * 0.12;
        bolt.scale.set(wide, 1, wide);
      }
    }
    if (hazard.kind === 'geyser') {
      const height = geyserHeight(hazard, flight.time);
      mesh.position.y = height - 2.4;
      mesh.rotation.y = flight.time * 2.2;
      this.puddles.take().position.set(at.x, -0.1, -hazard.s);
    }
    if (hazard.kind === 'balloon') mesh.rotation.y = flight.time * 0.2 + hazard.phase;
    if (hazard.kind === 'snowman') {
      // Winds up before the throw.
      const ahead = hazard.s - flight.s;
      mesh.rotation.set(ahead < 80 && ahead > 60 ? -0.25 : 0, Math.atan2(flight.x - hazard.x, ahead), 0);
      if (flight.friends.has(hazard.id)) {
        // So happy that he jumps.
        mesh.position.y += Math.abs(Math.sin(flight.time * 9)) * 1.3;
        mesh.rotation.z = Math.sin(flight.time * 9) * 0.16;
      } else if (flight.phase === 'flying' && ahead > 4 && ahead < 110) {
        const present = flight.presents.find((item) => item.snowman === hazard);
        // The low light of a chance, like over the cars of the express.
        this.placeBeam({ id: hazard.id, x: hazard.x, y: 5, s: hazard.s, gold: false }, present !== undefined || flight.aim.snowman === hazard, flight.time, ahead, present ? present.age / present.fallTime : null, EXPRESS, 0.4);
      }
    }
  }

  private placeGeese(hazard: Hazard, time: number): void {
    const { turn, birds } = geeseAt(hazard, time);
    birds.forEach((bird, i) => {
      const goose = this.hazards.get('geese')!.take();
      goose.position.set(bird.x, bird.y, -bird.s);
      // Turns towards the camera on its way back, never upside down.
      goose.rotation.set(0, Math.acos(Math.max(-1, Math.min(1, turn * 3))), 0);
      goose.scale.setScalar(1.35);
      goose.updateMatrix();
      const beat = Math.sin(time * 11 + i * 1.3) * 0.75 + 0.1;
      for (const side of [-1, 1]) {
        const wing = this.wings.take();
        wing.position.set(0, 0.25, side * 0.3).applyMatrix4(goose.matrix);
        wing.rotation.set(-beat, goose.rotation.y + (side < 0 ? Math.PI : 0), 0, 'YXZ');
        wing.scale.set(side * 1.35, 1.35, 1.35);
      }
    });
  }

  private placePickup(pickup: Pickup, time: number): void {
    const mesh = this.pickups.get(pickup.kind)!.take();
    mesh.position.set(pickup.x, pickup.y + Math.sin(time * 2 + pickup.id) * 0.25, -pickup.s);
    mesh.rotation.set(0.25, time * 1.8, pickup.kind === 'comet' ? 0.5 : 0);
    mesh.scale.setScalar(1.25);
  }

  /** `coming`: how far a present on its way to this chimney has got, 0 to 1. `gifts`: so many are wanted. */
  private placeBeam(target: Target, good: boolean, time: number, ahead: number, coming: number | null, color: THREE.Color, tall = 1, gifts = 1): void {
    const beam = this.beams.take();
    const { material, gift, more, crest } = beam.userData;
    beam.position.set(target.x, target.y, -target.s);
    const width = 1 - (coming ?? 0) * 0.75;
    beam.scale.set(width, 1, width);
    beam.children[0]!.scale.y = tall;
    (material.uniforms.uColor!.value as THREE.Color).copy(good ? GREEN : color);
    material.uniforms.uCover!.value = this.bright ? 0.85 : 0;
    material.uniforms.uPower!.value = (good ? 1.5 : target.gold ? 1.05 : 0.95) * Math.min(1, (230 - ahead) / 60) * smoothstep(-6, 3, ahead);
    gift.visible = coming === null;
    gift.position.y = 3.1 + Math.sin(time * 3 + target.id) * 0.3;
    gift.rotation.y = time * 1.6;
    more.forEach((mesh, i) => {
      mesh.visible = coming === null && gifts > i + 1;
      // Side by side, so everybody can count them.
      mesh.position.set(i ? -3.1 : 3.1, gift.position.y - 0.2, 0);
      mesh.rotation.y = -time * 1.6 - i;
      mesh.scale.setScalar(1.5 * (good ? 1.2 : 1));
    });
    crest.visible = target.gold && coming === null;
    crest.position.y = gift.position.y + 2.5;
    gift.scale.setScalar((target.gold || gifts > 1 ? 1.5 : 1.15) * (good ? 1.2 : 1));
  }

  private placeAim(aim: Aim, dt: number, visible: boolean): void {
    this.ring.visible = visible;
    if (!visible) return;
    this.lock += ((aim.target || aim.giant || aim.crown || aim.snowman || aim.wagon !== null ? 1 : 0) - this.lock) * Math.min(1, dt * 18);
    this.ring.position.set(aim.x, aim.y + 0.35, -aim.s);
    // In front of the giant and of the star the ring stands upright.
    this.ring.rotation.x = aim.giant === null && aim.crown === null ? 0 : Math.PI / 2;
    this.ring.scale.setScalar((aim.crown === null ? 1 : 1.5) * (1.05 - this.lock * 0.22 + (aim.perfect ? Math.sin(shared.time.value * 20) * 0.05 : 0)));
    const { uniforms } = this.ring.material;
    uniforms.uLock!.value = this.lock;
    // On clouds and cream in the sun nobody sees white: there the ring is dark and its edge is white.
    const [ring, edge] = this.bright ? [INK, WHITE] : [WHITE, INK];
    (uniforms.uColor!.value as THREE.Color).lerpColors(ring, GREEN, this.lock);
    (uniforms.uEdge!.value as THREE.Color).lerpColors(edge, INK, this.lock);
  }
}

/** Colours of sparkles for a delivered present. */
export const partyColors = (seed: number): THREE.Color[] => {
  const random = new Random(seed);
  const base = random.next();
  return [0, 0.12, 0.5, 0.62].map((shift) => new THREE.Color().setHSL((base + shift) % 1, 0.95, 0.62));
};
