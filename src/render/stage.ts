import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import type { Flight, FlightEvent } from '../game/flight';
import { Actors, partyColors } from './actors';
import { Finale, TREE_AHEAD } from './finale';
import { LANDS } from './lands';
import { shared } from './materials';
import { CLASSIC, type SleighLook } from './models/sleigh';
import { pointScale, Sparks } from './points';
import { Post } from './post';
import { Sky } from './sky';
import { SleighView } from './sleighView';
import { Snowfall } from './snowfall';
import { World } from './world';

const SKY_LIGHT = new THREE.Vector3(-0.55, 1, 0.5).normalize();
const SHADOW_SIZE = 46;

export interface Quality {
  pixels: number;
  shadows: boolean;
  /** Glow around lights. */
  bloom: boolean;
  snow: number;
  /** Share of decorations: 0 none, 1 all. */
  detail: number;
  /** How many parts of the valley, 80 metres each, are built in front of the sleigh. */
  ahead: number;
}

export type QualityName = 'minimal' | 'low' | 'medium' | 'high';

export const QUALITY: Record<QualityName, Quality> = {
  /** For computers without a graphics card, such as the one that runs the browser tests. */
  minimal: { pixels: 0.3, shadows: false, bloom: false, snow: 120, detail: 0, ahead: 1 },
  low: { pixels: 1, shadows: false, bloom: false, snow: 700, detail: 0.6, ahead: 3 },
  medium: { pixels: 1.25, shadows: true, bloom: true, snow: 1600, detail: 1, ahead: 4 },
  high: { pixels: 1.5, shadows: true, bloom: true, snow: 2600, detail: 1, ahead: 4 },
};

/** Draws a flight. Knows nothing about menus or keys. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.5, 420);
  readonly scene = new THREE.Scene();
  private readonly sky = new Sky();
  private readonly sparks = new Sparks();
  private readonly snowfall: Snowfall;
  private readonly actors = new Actors();
  private readonly moonlight = new THREE.DirectionalLight('#ffffff', 2);
  private readonly ambient = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  private sleigh: SleighView;
  private world: World | null = null;
  private flight: Flight | null = null;
  private finale: Finale | null = null;
  private post: Post | null = null;
  /** 0 behind the sleigh, 1 in front of the tree. */
  private farewell = 0;
  private hurry = 0;
  private shake = 0;
  private readonly look = new THREE.Vector3();
  private readonly eye = new THREE.Vector3(0, 21, 12);
  private readonly projected = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();

  constructor(
    canvas: HTMLCanvasElement,
    public quality: Quality,
    look: SleighLook = CLASSIC,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.pixels >= 1, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.snowfall = new Snowfall(QUALITY.high.snow);
    this.sleigh = new SleighView(look);
    const { shadow } = this.moonlight;
    shadow.mapSize.setScalar(2048);
    shadow.camera.left = shadow.camera.bottom = -SHADOW_SIZE;
    shadow.camera.right = shadow.camera.top = SHADOW_SIZE;
    shadow.camera.near = 10;
    shadow.camera.far = 190;
    shadow.bias = -0.0006;
    shadow.normalBias = 0.05;
    this.scene.add(this.sky.mesh, this.moonlight, this.moonlight.target, this.ambient, this.sparks.points, this.snowfall.points, this.actors.group, this.sleigh.group);
    this.setQuality(quality);
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    if (this.world) this.world.quality = quality;
    if (this.renderer.shadowMap.enabled !== quality.shadows) {
      this.renderer.shadowMap.enabled = this.moonlight.castShadow = quality.shadows;
      this.scene.traverse((object) => {
        if (object instanceof THREE.Mesh) for (const material of [object.material].flat() as THREE.Material[]) material.needsUpdate = true;
      });
    }
    if (quality.bloom && !this.post) this.post = new Post(this.renderer, this.scene, this.camera);
    if (!quality.bloom) {
      this.post?.dispose();
      this.post = null;
    }
    this.snowfall.points.geometry.setDrawRange(0, quality.snow);
    this.resize();
  }

  /** Puts a new flight on the stage. */
  show(flight: Flight): void {
    this.flight = flight;
    this.world?.dispose();
    const land = LANDS[flight.night.land];
    this.world = new World(flight.course, this.quality);
    this.scene.add(this.world.group);
    this.world.update(flight.s, true);
    this.scene.fog = new THREE.Fog(land.fog.color, land.fog.near, land.fog.far);
    this.sky.apply(land, flight.night.land === 'blizzard' ? 0.8 : flight.night.land === 'harbour' ? 0.25 : 0);
    this.moonlight.color.set(land.moon.color);
    this.moonlight.intensity = land.moon.intensity;
    this.ambient.color.set(land.ambient.sky);
    this.ambient.groundColor.set(land.ambient.ground);
    this.ambient.intensity = land.ambient.intensity;
    shared.rim.value.set(land.rim);
    shared.snowColor.value.set(land.ground.snow);
    this.sparks.clear();
    this.finale?.dispose();
    this.finale = null;
    if (Number.isFinite(flight.night.length)) {
      this.finale = new Finale(flight.night.length + TREE_AHEAD);
      this.scene.add(this.finale.group);
    }
    this.farewell = 0;
    this.eye.set(flight.x * 0.7, flight.y + 7, -flight.s + 13);
  }

  changeSleigh(look: SleighLook): void {
    this.sleigh.dispose();
    this.sleigh = new SleighView(look);
    this.scene.add(this.sleigh.group);
  }

  resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.quality.pixels));
    this.renderer.setSize(width, height, false);
    this.post?.resize(width, height, this.renderer.getPixelRatio());
    this.camera.aspect = width / height;
    // An upright phone needs a wider view to show the whole valley.
    this.camera.fov = clamp(60 + (1.2 - this.camera.aspect) * 26, 56, 80);
    this.camera.updateProjectionMatrix();
    pointScale.value = (height * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }

  /** Screen position of a point in the world, or null behind the camera. Same bend as the shaders. */
  project(x: number, y: number, s: number): { x: number; y: number } | null {
    const point = this.projected.set(x, y, -s).applyMatrix4(this.camera.matrixWorldInverse);
    if (point.z > -1) return null;
    const far = Math.max(0, -point.z - 12);
    point.x += shared.bend.value.x * far * far;
    point.y -= shared.bend.value.y * far * far;
    point.applyMatrix4(this.camera.projectionMatrix);
    return { x: (point.x * 0.5 + 0.5) * window.innerWidth, y: (0.5 - point.y * 0.5) * window.innerHeight };
  }

  /** The flight reached the tree: light it up to the share of delivered presents. */
  celebrate(share: number, rating: number): void {
    this.finale?.start(share, rating);
  }

  react(event: FlightEvent): void {
    const flight = this.flight!;
    if (event.type === 'delivered') {
      const { x, y, s, gold } = event.target;
      this.burst(x, y + 0.5, s, partyColors(event.target.id * 7 + 3), event.perfect || gold ? 90 : 45, event.perfect ? 11 : 8);
      this.sleigh.celebrate();
    } else if (event.type === 'star') {
      const { x, y, s } = event.star;
      this.burst(x, y, s + 0.8, [new THREE.Color('#ffe27a'), new THREE.Color('#ffffff')], 9, 4, 0.3, flight.speed);
    } else if (event.type === 'pickup') {
      const { x, y, s } = event.pickup;
      this.burst(x, y, s, [new THREE.Color('#ffffff'), new THREE.Color('#ff9ad0'), new THREE.Color('#8fe8ff')], 50, 8, 0.5, flight.speed);
    } else if (event.type === 'hit') {
      this.shake = 1;
      this.burst(event.x, event.y, event.s, [new THREE.Color('#ffffff'), new THREE.Color('#a9c4ff')], 70, 10, 0.55, flight.speed * 0.7);
    } else if (event.type === 'smashed') {
      this.shake = 0.4;
      this.burst(event.hazard.x, Math.min(flight.y, 20), event.hazard.s, [new THREE.Color('#ffffff'), new THREE.Color('#ffb13c')], 110, 14, 0.6, flight.speed * 0.5);
    } else if (event.type === 'wasted') {
      this.burst(event.x, 0.6, event.s, [new THREE.Color('#dfe9ff')], 22, 5, 0.4);
    }
  }

  render(time: number, dt: number, showAim: boolean): void {
    const { flight, world } = this;
    if (!flight || !world) return;
    const land = LANDS[flight.night.land];
    shared.time.value = time;
    shared.wind.value = damp(shared.wind.value, flight.gust, 3, dt);
    shared.bend.value.x = Math.sin(flight.s * 0.0021) * 0.00042;
    world.update(flight.s);
    this.actors.update(flight, time, dt, showAim);
    const { finale } = this;
    if (finale) {
      finale.group.visible = finale.s - flight.s < 330;
      if (finale.group.visible) finale.update(time, dt, this.sparks);
    }
    this.sleigh.update(
      finale?.running ? finale.sleigh(flight, flight.speed) : { x: flight.x, y: flight.y, z: -flight.s, vx: flight.vx, vy: flight.vy, speed: flight.speed },
      time, dt, this.sparks, flight.safe > 0 && flight.phase === 'flying', flight.comet > 0,
    );
    this.sparks.update(dt);
    this.moveCamera(flight, time, dt);
    this.snowfall.update(dt, land.snowfall.amount, land.snowfall.fall, flight.gust * 2.2 + 0.6);
    this.sky.mesh.position.copy(this.camera.position);
    this.sky.shift(this.camera.position.x);
    this.moveMoonlight(flight);
    this.hurry = damp(this.hurry, flight.comet > 0 && flight.phase === 'flying' ? 1 : 0, 5, dt);
    if (this.post) this.post.render(this.hurry);
    else this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.world?.dispose();
    this.finale?.dispose();
    this.post?.dispose();
    this.actors.dispose();
    this.sleigh.dispose();
    this.renderer.dispose();
  }

  private moveCamera(flight: Flight, time: number, dt: number): void {
    const boost = flight.comet > 0 ? 1 : 0;
    const upright = clamp(1.2 - this.camera.aspect, 0, 0.7);
    this.eye.x = damp(this.eye.x, flight.x * 0.78, 7, dt);
    this.eye.y = damp(this.eye.y, flight.y * 0.82 + 12 + upright * 3, 6, dt);
    const back = 12.5 + upright * 5 - boost * 1.5;
    this.eye.z = -flight.s + back;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const rattle = this.shake * this.shake * 0.8;
    this.camera.position.set(
      this.eye.x + Math.sin(time * 61) * rattle,
      this.eye.y + Math.sin(time * 73) * rattle,
      this.eye.z,
    );
    this.look.set(flight.x * 0.62, this.eye.y - 13, -flight.s - 26);
    this.camera.up.set(Math.sin(-clamp(flight.vx / 19, -1, 1) * 0.045), 1, 0);
    if (this.finale?.running) {
      // Glide to a place from where the whole tree is visible.
      this.farewell = Math.min(1, this.farewell + dt / 3.2);
      const t = smoothstep(0, 1, this.farewell);
      const treeZ = -this.finale.s;
      const back = 52 + upright * 50;
      this.camera.position.lerp(this.spot.set(Math.sin(time * 0.12) * 5, 13, treeZ + back), t);
      this.look.lerp(this.spot.set(lerp(12, 0, clamp(upright * 3, 0, 1)), 17 + upright * -30, treeZ), t);
      this.camera.up.set(0, 1, 0);
    }
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
  }

  private moveMoonlight(flight: Flight): void {
    // Whole texels only, otherwise the edges of shadows crawl.
    const texel = (SHADOW_SIZE * 2) / 2048;
    const z = Math.round((-flight.s - 30) / texel) * texel;
    this.moonlight.target.position.set(0, 0, z);
    this.moonlight.position.copy(SKY_LIGHT).multiplyScalar(100).add(this.moonlight.target.position);
  }

  private burst(x: number, y: number, s: number, colors: readonly THREE.Color[], count: number, force: number, size = 0.5, carry = 0): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const lift = Math.random() * 2 - 0.6;
      const speed = force * (0.35 + Math.random() * 0.65);
      const flat = Math.sqrt(Math.max(0, 1 - (lift / 1.4) ** 2));
      this.sparks.add({
        x, y, z: -s, vx: Math.cos(angle) * flat * speed, vy: lift * speed, vz: Math.sin(angle) * flat * speed - carry,
        life: 0.6 + Math.random() * 0.9, size: size * (0.7 + Math.random() * 0.9), grow: 0.1,
        color: colors[i % colors.length]!, strength: 1.3, gravity: 7, drag: 1.6,
      });
    }
  }
}

