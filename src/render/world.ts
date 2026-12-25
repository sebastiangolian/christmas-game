import * as THREE from 'three';
import { CHUNK, chimneyOf, xOf, type Course, type Target } from '../game/course';
import { HOUSES, type HouseKind } from '../game/houses';
import type { Model } from './builder';
import { landAt, type Land, type Night } from '../game/nights';
import { LANDS, type PropKind } from './lands';
import { groundMaterial, poolMaterial, solidMaterial } from './materials';
import { buildIsland, buildSails } from './models/clouds';
import { buildHouse, houseLooks } from './models/houses';
import { buildProp } from './models/props';
import { glowPoints, smokePoints, type Glow } from './points';
import { decorate, footOf, GROUND_STEPS, GROUND_X, groundHeight, underFoot } from './scenery';
import { trackShape } from './train';
import type { Quality } from './stage';

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const place = new THREE.Vector3();
const size = new THREE.Vector3();

/** From this many parts ahead on, things are drawn with less detail. */
const FAR = 2;

interface Part {
  group: THREE.Group;
  near: THREE.Mesh[];
  far: THREE.Mesh[];
  afloat: Afloat[];
}

/** A house whose island drifts. */
interface Afloat {
  target: Target;
  group: THREE.Group;
}

interface Batch {
  model: Model;
  /** The same thing for the distance. */
  far: Model;
  matrices: THREE.Matrix4[];
}

/** Things that keep their places to each other. */
interface Layer {
  group: THREE.Group;
  batches: Map<string, Batch>;
  glows: Glow[];
  light: { x: number; y: number; z: number; size: number; color: THREE.Color }[];
}

const layer = (group: THREE.Group): Layer => ({ group, batches: new Map(), glows: [], light: [] });

const models = new Map<string, Model>();
const modelFor = (key: string, build: () => Model): Model => {
  let model = models.get(key);
  if (!model) models.set(key, (model = build()));
  return model;
};

interface Foot {
  radius: number;
  height: number;
  /** How far it goes on under the ground, made for a place that is not level. */
  depth: number;
}

const feet = new WeakMap<THREE.BufferGeometry, Foot>();
/** How far a thing reaches where it touches the ground, and how high and deep it is. */
export const footOfModel = ({ geometry }: Model): Foot => {
  let foot = feet.get(geometry);
  if (!foot) {
    foot = { radius: 0, height: 0, depth: 0 };
    const { array, count } = geometry.getAttribute('position');
    for (let i = 0; i < count * 3; i += 3) {
      const y = array[i + 1]!;
      if (y < 0.5) foot.radius = Math.max(foot.radius, Math.hypot(array[i]!, array[i + 2]!));
      foot.height = Math.max(foot.height, y);
      foot.depth = Math.max(foot.depth, -y);
    }
    feet.set(geometry, foot);
  }
  return foot;
};

/** Height for a thing on uneven ground, or null where it would be buried on one side to be on the ground on the other. */
export const standOn = (kind: PropKind, x: number, s: number, scale: number, { radius, height, depth }: Foot, night: Night): number | null => {
  const { low, high, middle } = underFoot(x, s, radius * scale, night);
  // A lump sticks in every slope and has no side that could hang in the air.
  if (kind === 'rock') return middle - height * scale * 0.25;
  // Its lowest point decides, unless the model goes on under the ground.
  const y = Math.min(middle, low + depth * scale);
  return y < middle && high - y > height * scale * 0.6 ? null : y;
};

/** Builds the valley part by part in front of the sleigh and removes it behind. */
export class World {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<number, Part>();
  private readonly solid: THREE.Material;
  private readonly grounds = new Map<string, THREE.Material>();
  private readonly pools = poolMaterial();
  private readonly poolShape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  constructor(
    private readonly course: Course,
    /** Used for parts that are built from now on. */
    public quality: Pick<Quality, 'detail' | 'ahead'>,
  ) {
    this.solid = solidMaterial();
  }

  /** Builds at most one new part per call after the first, so a frame never waits for many. `behind`: parts that stay behind the sleigh. */
  update(s: number, all = false, behind = 1): void {
    const index = Math.floor(s / CHUNK);
    for (const [key, chunk] of this.chunks) {
      if (key >= index - behind) continue;
      this.group.remove(chunk.group);
      this.release(chunk.group);
      this.chunks.delete(key);
    }
    for (let key = index - behind; key <= index + this.quality.ahead; key++) {
      if (this.chunks.has(key)) continue;
      const chunk = this.build(key);
      this.chunks.set(key, chunk);
      this.group.add(chunk.group);
      if (!all) break;
    }
    const far = this.quality.detail < 1 ? FAR - 1 : FAR;
    for (const [key, chunk] of this.chunks) {
      const near = key - index < far;
      for (const mesh of chunk.near) mesh.visible = near;
      for (const mesh of chunk.far) mesh.visible = !near;
      for (const { target, group } of chunk.afloat) group.position.x = xOf(target, s) - target.x;
    }
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) this.release(chunk.group);
    this.chunks.clear();
    this.solid.dispose();
    this.grounds.forEach((ground) => ground.dispose());
    this.pools.dispose();
    this.poolShape.dispose();
    this.group.removeFromParent();
  }

  private release(chunk: THREE.Group): void {
    chunk.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
      else if (object instanceof THREE.Mesh || object instanceof THREE.Points) object.geometry.dispose();
    });
  }

  private build(index: number): Part {
    const { course } = this;
    const { night } = course;
    const { land } = landAt(night, index * CHUNK);
    const group = new THREE.Group();
    group.add(this.buildGround(index));
    const rails = index < 0 ? null : trackShape(night, index * CHUNK, CHUNK);
    if (rails) {
      const mesh = new THREE.Mesh(rails, this.solid);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    const chunk = course.chunk(index);
    const { detail } = this.quality;
    const { props, houses } = detail ? decorate(night, course.seed, chunk) : { props: [], houses: [] };
    const still = layer(group);
    let { batches, glows, light } = still;
    const put = (key: string, build: (simple: boolean) => Model, x: number, s: number, turn: number, scale: number, y: number): void => {
      let batch = batches.get(key);
      if (!batch) batches.set(key, (batch = { model: modelFor(key, () => build(false)), far: modelFor(`${key} far`, () => build(true)), matrices: [] }));
      matrix.compose(place.set(x, y, -s), quaternion.setFromAxisAngle(up, turn), size.setScalar(scale));
      batch.matrices.push(matrix.clone());
      for (const halo of batch.model.halos) {
        const at = halo.at.clone().applyMatrix4(matrix);
        glows.push({ x: at.x, y: at.y, z: at.z, size: halo.size * scale, color: halo.color, strength: 0.34 });
        if (halo.at.y * scale < 6) light.push({ x: at.x, y, z: at.z, size: halo.size * scale * 2.1, color: halo.color });
      }
    };
    /** In Cloud Kingdom every house has its own piece of ground. */
    const island = (kind: HouseKind, x: number, s: number, scale: number, y: number): void => {
      if (land !== 'clouds') return;
      const variant = Math.abs(Math.round(s + x)) % 3;
      const wide = HOUSES[kind].width > 6.8 ? 1.14 : 1;
      put(`island ${variant}`, (simple) => buildIsland(5.1, variant, simple), x, s, variant * 2.1, scale * wide, y);
    };
    const afloat: Afloat[] = [];
    const layers = [still];
    for (const house of chunk.houses) {
      const drifts = house.target?.drift;
      if (drifts) {
        const own = layer(new THREE.Group());
        ({ batches, glows, light } = own);
        layers.push(own);
        group.add(own.group);
        afloat.push({ target: house.target!, group: own.group });
        put('sails', (simple) => buildSails(simple), house.x, house.s, 0, 1, 0);
      }
      island(house.kind, house.x, house.s, 1, 0);
      const look = house.look % houseLooks(house.kind);
      put(`house ${house.kind} ${look}`, (simple) => buildHouse(house.kind, look, simple), house.x, house.s, house.facing > 0 ? 0 : Math.PI, 1, 0);
      if (drifts) ({ batches, glows, light } = still);
    }
    // Snowmen of a snowball fight need something to stand on up here.
    if (land === 'clouds') for (const { kind, x, s, id } of chunk.hazards) if (kind === 'snowman') put(`island ${id % 3}`, (simple) => buildIsland(5.1, id % 3, simple), x, s, id, 0.55, 0);
    const smoking = chunk.houses.filter((house) => !house.target && house.look % 3).map(chimneyOf);
    if (smoking.length) {
      const smoke = smokePoints(smoking.map(({ x, y, s }) => ({ x, y, z: -s })));
      smoke.frustumCulled = false;
      smoke.renderOrder = 4;
      group.add(smoke);
    }
    for (const house of houses) {
      const look = house.look % houseLooks(house.kind);
      const y = house.y ?? underFoot(house.x, house.s, footOf(house.kind) * house.scale, night).low + 0.15;
      island(house.kind, house.x, house.s, house.scale, y);
      put(`house ${house.kind} ${look}`, (simple) => buildHouse(house.kind, look, simple), house.x, house.s, house.turn, house.scale, y);
    }
    props.forEach((prop, i) => {
      if (course.spotsAt(prop.s).some(({ x, s }) => Math.abs(s - prop.s) < 6.5 && Math.abs(x - prop.x) < 6.5)) return;
      if (detail < 1 && i % 3 === 2 && prop.kind !== 'lamp') return;
      const key = `prop ${land} ${prop.kind} ${prop.variant}`;
      const build = (simple: boolean) => buildProp(prop.kind, prop.variant, LANDS[land], simple);
      const y = land === 'clouds' ? groundHeight(prop.x, prop.s, night) : standOn(prop.kind, prop.x, prop.s, prop.scale, footOfModel(modelFor(key, () => build(false))), night);
      if (y !== null) put(key, build, prop.x, prop.s, prop.turn, prop.scale, y - 0.05);
    });
    const near: THREE.Mesh[] = [];
    const far: THREE.Mesh[] = [];
    for (const { group, batches, glows, light } of layers) this.furnish(group, batches, glows, light, near, far);
    return { group, near, far, afloat };
  }

  /** Turns what was collected into meshes. */
  private furnish(group: THREE.Group, batches: Layer['batches'], glows: Layer['glows'], light: Layer['light'], near: THREE.Mesh[], far: THREE.Mesh[]): void {
    for (const batch of batches.values()) {
      for (const [model, list] of [[batch.model, near], [batch.far, far]] as const) {
        const mesh = new THREE.InstancedMesh(model.geometry, this.solid, batch.matrices.length);
        batch.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
        // Shadows are drawn without the turning, so moving things have none.
        mesh.castShadow = list === near && !model.moving;
        mesh.receiveShadow = !model.moving;
        mesh.computeBoundingSphere();
        // The bend moves things down, out of the sphere three.js tests against.
        mesh.boundingSphere!.radius += 45;
        list.push(mesh);
        group.add(mesh);
      }
    }
    if (light.length) {
      const mesh = new THREE.InstancedMesh(this.poolShape, this.pools, light.length);
      light.forEach(({ x, y, z, size: wide, color }, i) => {
        mesh.setMatrixAt(i, matrix.makeScale(wide, 1, wide).setPosition(x, y + 0.42, z));
        mesh.setColorAt(i, color.clone().multiplyScalar(0.6));
      });
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      group.add(mesh);
    }
    if (glows.length) {
      const points = glowPoints(glows);
      points.frustumCulled = false;
      points.renderOrder = 2;
      group.add(points);
    }
  }

  /** One material per land, and one for every change from a land to the next. */
  private groundFor(index: number): THREE.Material {
    const start = index * CHUNK;
    const { land, next } = landAt(this.course.night, start);
    const from = landAt(this.course.night, start).mix;
    const to = landAt(this.course.night, start + CHUNK - 0.01).mix;
    const key = to > 0 ? `${land} ${next} ${start}` : land;
    let ground = this.grounds.get(key);
    if (!ground) {
      const look = (name: Land) => LANDS[name].ground;
      ground = to > 0 ? groundMaterial(look(land), { look: look(next), start, length: CHUNK, from, to }) : groundMaterial(look(land));
      this.grounds.set(key, ground);
    }
    return ground;
  }

  private buildGround(index: number): THREE.Mesh {
    const { night } = this.course;
    const position: number[] = [];
    const normal: number[] = [];
    const indices: number[] = [];
    const wide = GROUND_X.length;
    const start = index * CHUNK;
    for (let row = 0; row <= GROUND_STEPS; row++) {
      const s = start + (row / GROUND_STEPS) * CHUNK;
      for (const x of GROUND_X) {
        position.push(x, groundHeight(x, s, night), -s);
        // From the height function itself, so parts meet without a seam.
        const dx = groundHeight(x + 0.8, s, night) - groundHeight(x - 0.8, s, night);
        const ds = groundHeight(x, s + 0.8, night) - groundHeight(x, s - 0.8, night);
        place.set(-dx, 1.6, ds).normalize();
        normal.push(place.x, place.y, place.z);
      }
    }
    for (let row = 0; row < GROUND_STEPS; row++) {
      for (let i = 0; i < wide - 1; i++) {
        const a = row * wide + i;
        indices.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, this.groundFor(index));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}
