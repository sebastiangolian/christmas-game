import * as THREE from 'three';
import { CHUNK, chimneyOf, type Course } from '../game/course';
import type { Model } from './builder';
import { landAt, type Land } from '../game/nights';
import { LANDS } from './lands';
import { groundMaterial, poolMaterial, solidMaterial } from './materials';
import { buildHouse, houseLooks } from './models/houses';
import { buildProp } from './models/props';
import { glowPoints, smokePoints, type Glow } from './points';
import { decorate, groundHeight } from './scenery';
import type { Quality } from './stage';

const GROUND_X = [-120, -96, -78, -64, -52, -43, -36, -30, -25, -21, -17, -12, -7, -3, 0, 3, 7, 12, 17, 21, 25, 30, 36, 43, 52, 64, 78, 96, 120];
const GROUND_STEPS = 16;

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const place = new THREE.Vector3();
const size = new THREE.Vector3();

interface Batch {
  model: Model;
  matrices: THREE.Matrix4[];
}

const models = new Map<string, Model>();
const modelFor = (key: string, build: () => Model): Model => {
  let model = models.get(key);
  if (!model) models.set(key, (model = build()));
  return model;
};

/** Builds the valley part by part in front of the sleigh and removes it behind. */
export class World {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<number, THREE.Group>();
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

  /** Builds at most one new part per call after the first, so a frame never waits for many. */
  update(s: number, all = false): void {
    const index = Math.floor(s / CHUNK);
    for (const [key, chunk] of this.chunks) {
      if (key >= index - 1) continue;
      this.group.remove(chunk);
      this.release(chunk);
      this.chunks.delete(key);
    }
    for (let key = index - 1; key <= index + this.quality.ahead; key++) {
      if (this.chunks.has(key)) continue;
      const chunk = this.build(key);
      this.chunks.set(key, chunk);
      this.group.add(chunk);
      if (!all) break;
    }
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) this.release(chunk);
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

  private build(index: number): THREE.Group {
    const { course } = this;
    const { night } = course;
    const { land } = landAt(night, index * CHUNK);
    const group = new THREE.Group();
    group.add(this.buildGround(index));
    const chunk = course.chunk(index);
    const { detail } = this.quality;
    const { props, houses } = detail ? decorate(night, course.seed, chunk) : { props: [], houses: [] };
    const batches = new Map<string, Batch>();
    const glows: Glow[] = [];
    const light: { x: number; y: number; z: number; size: number; color: THREE.Color }[] = [];
    const put = (key: string, build: () => Model, x: number, s: number, turn: number, scale: number, y: number): void => {
      let batch = batches.get(key);
      if (!batch) batches.set(key, (batch = { model: modelFor(key, build), matrices: [] }));
      matrix.compose(place.set(x, y, -s), quaternion.setFromAxisAngle(up, turn), size.setScalar(scale));
      batch.matrices.push(matrix.clone());
      for (const halo of batch.model.halos) {
        const at = halo.at.clone().applyMatrix4(matrix);
        glows.push({ x: at.x, y: at.y, z: at.z, size: halo.size * scale, color: halo.color, strength: 0.34 });
        if (halo.at.y * scale < 6) light.push({ x: at.x, y, z: at.z, size: halo.size * scale * 2.1, color: halo.color });
      }
    };
    for (const house of chunk.houses) {
      const look = house.look % houseLooks(house.kind);
      put(`house ${house.kind} ${look}`, () => buildHouse(house.kind, look), house.x, house.s, house.facing > 0 ? 0 : Math.PI, 1, 0);
    }
    const smoking = chunk.houses.filter((house) => !house.target && house.look % 3).map(chimneyOf);
    if (smoking.length) {
      const smoke = smokePoints(smoking.map(({ x, y, s }) => ({ x, y, z: -s })));
      smoke.frustumCulled = false;
      smoke.renderOrder = 4;
      group.add(smoke);
    }
    for (const house of houses) {
      const look = house.look % houseLooks(house.kind);
      const y = Math.min(...[-3, 3].flatMap((dx) => [-3, 3].map((ds) => groundHeight(house.x + dx, house.s + ds, night)))) + 0.5;
      put(`house ${house.kind} ${look}`, () => buildHouse(house.kind, look), house.x, house.s, house.turn, house.scale, y);
    }
    props.forEach((prop, i) => {
      if (detail < 1 && i % 3 === 2 && prop.kind !== 'lamp') return;
      const y = groundHeight(prop.x, prop.s, night) - 0.05;
      put(`prop ${land} ${prop.kind} ${prop.variant}`, () => buildProp(prop.kind, prop.variant, LANDS[land]), prop.x, prop.s, prop.turn, prop.scale, y);
    });
    for (const { model, matrices } of batches.values()) {
      const mesh = new THREE.InstancedMesh(model.geometry, this.solid, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      // Shadows are drawn without the turning, so moving things have none.
      mesh.castShadow = !model.moving;
      mesh.receiveShadow = !model.moving;
      mesh.computeBoundingSphere();
      // The bend moves things down, out of the sphere three.js tests against.
      mesh.boundingSphere!.radius += 45;
      group.add(mesh);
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
    return group;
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
