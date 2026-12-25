import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import type { FlightEvent } from '../game/events';
import { Mirrored, type Duel } from '../game/duel';
import type { Flight } from '../game/flight';
import { Actors, partyColors } from './actors';
import { firework } from './fireworks';
import { GIANT_PLACE, Finale } from './finale';
import { GiantView } from './giantView';
import { Ghost } from './ghost';
import { CARS } from '../game/express';
import { TREE_AHEAD } from '../game/crown';
import { Giant } from '../game/giant';
import type { Rival } from '../game/trace';
import type { Keepsake } from '../game/keepsakes';
import { landAt } from '../game/nights';
import { landBetween, LANDS, type LandLook } from './lands';
import { shared } from './materials';
import { otherSleigh, SLEIGHS, type SleighLook } from '../game/sleighs';
import { TEAMS, type Team } from '../game/teams';
import { pointScale, Sparks } from './points';
import { MagpieView } from './magpie';
import { Post } from './post';
import { Sky } from './sky';
import { SleighView } from './sleighView';
import { MOST_SNOW, Snowfall } from './snowfall';
import { Train } from './train';
import { World } from './world';
import type { View } from '../ui/orbit';

const SKY_LIGHT = new THREE.Vector3(-0.55, 1, 0.5).normalize();
const SHADOW_SIZE = 46;
const WREATH_COLORS = ['#7dff9a', '#ffd98a'].map((color) => new THREE.Color(color));
const DANGER = new THREE.Color('#ff2a3f');
/** Seconds a rocket climbs. */
const ROCKET_TIME = 0.34;

/** A rocket that a house sends up when its present arrives. */
interface Rocket {
  from: { x: number; y: number; s: number };
  to: { x: number; y: number; s: number };
  age: number;
  big: boolean;
  colors: readonly THREE.Color[];
}

const CROWN_COLORS = [new THREE.Color('#ffe27a'), new THREE.Color('#ffffff'), new THREE.Color('#ffb13c')];
const LAMP_COLORS = [new THREE.Color('#ffd98a'), new THREE.Color('#ffffff')];
const DARE_COLORS = [new THREE.Color('#3f8dff'), new THREE.Color('#ffffff')];
const HEART_COLORS = ['#ff4d6d', '#ff9ab0', '#ffd98a'].map((color) => new THREE.Color(color));

export interface Quality {
  pixels: number;
  shadows: boolean;
  /** Glow around lights. */
  bloom: boolean;
  snow: number;
  /** Share of decorations: 0 none, 1 all. */
  detail: number;
  /** Milliseconds between two pictures, if not every frame has one. */
  rest?: number;
  /** How many parts of the valley, 80 metres each, are built in front of the sleigh. */
  ahead: number;
}

export type QualityName = 'minimal' | 'low' | 'medium' | 'high';

export const QUALITY: Record<QualityName, Quality> = {
  /** For computers without a graphics card, such as the one that runs the browser tests. Drawing every frame would keep all of its processors busy. */
  minimal: { pixels: 0.3, shadows: false, bloom: false, snow: 120, detail: 0, ahead: 1, rest: 150 },
  low: { pixels: 1, shadows: false, bloom: false, snow: 700, detail: 0.6, ahead: 3 },
  medium: { pixels: 1.25, shadows: true, bloom: true, snow: 1600, detail: 1, ahead: 4 },
  high: { pixels: 1.5, shadows: true, bloom: true, snow: 2600, detail: 1, ahead: 4 },
};

/** Metres from the sleigh at which the lamp of the workshop has its full light. */
const LAMP_FAR = 9;

/** Metres around the own tree that stay in the picture. */
const TREE_ROOM = { width: 33, height: 47 };

/** Parts of the valley behind the sleigh that a picture may show. */
const VIEW_BEHIND = 3;
/** Half of the width of the shadows in it. */
const VIEW_SHADOW = 84;
/** Metres from the middle to the far side of a sleigh at the edge of the valley, with some air. */
const WIDEST = 20;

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
  private giant: GiantView | null = null;
  private readonly friend = Giant.friend();
  private train: Train | null = null;
  private ghost: Ghost | null = null;
  private magpie: MagpieView | null = null;
  private landKey = '';
  private landLook: LandLook | null = null;
  /** 0 the weather of the land, 1 a clear morning. */
  private dawn = 0;
  private readonly fogColor = new THREE.Color();
  private post: Post | null = null;
  /** 0 behind the sleigh, 1 in front of the tree. */
  private farewell = 0;
  private dressed: { look: SleighLook; team: Team };
  /** Two sleighs at once, and what belongs to the one on the left. */
  private duel: Duel | null = null;
  private second: { actors: Actors; sleigh: SleighView } | null = null;
  /** The fog of the harbour and its lamps, as in `Flight.air`. */
  private air = 0;
  /** The free part of the window that the camera fills, also while it moves away again. */
  private drawnAt = -Infinity;
  private framed = { x: 0, y: 0, width: 1, height: 1, team: false };
  private far = 12;
  private hurry = 0;
  /** In the workshop the camera looks at the sleigh from the side. */
  portrait: { x: number; y: number; width: number; height: number; team: boolean } | null = null;
  /** Seconds until the next firework in the far sky. */
  private untilFirework = 1;
  /** Called when the train greets the sleigh. */
  onWhistle: () => void = () => undefined;
  /** What the player has collected for the tree at the end of every flight. */
  keepsakes: readonly Keepsake[] = [];
  /** Snowmen who come to the tree. */
  friends = 0;
  /** No shaking, leaning or speed blur. */
  still = false;
  /** The free part of the window that the tree fills when the player looks at the own one. */
  treeFrame: { x: number; y: number; width: number; height: number } | null = null;
  /** Somebody takes a picture: the camera goes around the sleigh. */
  view: View | null = null;
  private closeness = 0;
  /** Lights of the tree and of the giant. They are always in the scene, dark when not needed. */
  private readonly treeGlow = new THREE.PointLight('#ffb45e', 0, 90, 1.3);
  private readonly heartGlow = new THREE.PointLight('#ff5a70', 0, 60, 1.4);
  private readonly lamp = new THREE.PointLight('#fff0dc', 0, 40, 1.2);
  /** Chimneys that have just got a present. */
  private fountains: { x: number; y: number; s: number; left: number; colors: THREE.Color[] }[] = [];
  private rockets: Rocket[] = [];
  private shake = 0;
  private readonly look = new THREE.Vector3();
  private readonly eye = new THREE.Vector3(0, 21, 12);
  /** Metres to each side of the middle that are in the picture of a race of two. */
  private width = WIDEST;
  private readonly projected = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();

  constructor(
    canvas: HTMLCanvasElement,
    public quality: Quality,
    look: SleighLook = SLEIGHS[0],
    team: Team = TEAMS[0],
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.pixels >= 1, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.snowfall = new Snowfall(Math.ceil(QUALITY.high.snow * MOST_SNOW));
    this.dressed = { look, team };
    this.sleigh = new SleighView(look, team);
    const { shadow } = this.moonlight;
    shadow.mapSize.setScalar(2048);
    shadow.camera.left = shadow.camera.bottom = -SHADOW_SIZE;
    shadow.camera.right = shadow.camera.top = SHADOW_SIZE;
    shadow.camera.near = 10;
    shadow.camera.far = 190;
    shadow.bias = -0.0006;
    shadow.normalBias = 0.05;
    this.scene.fog = new THREE.Fog('#000000', 10, 100);
    this.scene.add(this.sky.mesh, this.moonlight, this.moonlight.target, this.ambient, this.sparks.points, this.snowfall.points, this.actors.group, this.sleigh.group, this.lamp, this.treeGlow, this.heartGlow);
    this.actors.onRocket = (x, y, s) => firework(this.sparks, { x, y, z: -s, size: 1.1, force: 10, sparks: 60 });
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
    this.snowfall.points.geometry.setDrawRange(0, Math.ceil(quality.snow * MOST_SNOW));
    this.resize();
  }

  /** Puts a new flight on the stage, and an earlier one that flies along. */
  show(flight: Flight, rival: Rival | null = null, duel: Duel | null = null): void {
    this.flight = flight;
    this.pairUp(duel);
    this.farewell = 0;
    this.dawn = 0;
    this.air = flight.air;
    this.world?.dispose();
    const land = this.enterLand(flight, true);
    this.world = new World(duel ? new Mirrored(flight.night, flight.seed) : flight.course, this.quality);
    this.scene.add(this.world.group);
    this.world.update(flight.s, true);
    this.setWeather(land);
    this.sparks.clear();
    this.fountains = [];
    this.rockets = [];
    this.finale?.dispose();
    this.finale = null;
    if (Number.isFinite(flight.night.length)) {
      this.finale = new Finale(this.treeGlow, flight.night.land);
      this.finale.decorate(this.keepsakes);
      this.finale.invite(this.friends);
      this.scene.add(this.finale.group);
    }
    this.train?.dispose();
    this.train = flight.express ? new Train(flight.night) : null;
    if (this.train) this.scene.add(this.train.group);
    this.magpie?.dispose();
    this.magpie = flight.theft ? new MagpieView() : null;
    if (this.magpie) this.scene.add(this.magpie.group);
    this.ghost?.dispose();
    this.ghost = rival ? new Ghost(rival.trace, rival.team) : null;
    if (this.ghost) this.scene.add(this.ghost.group);
    this.giant?.dispose();
    this.giant = null;
    if (flight.night.giantAt || flight.night.land === 'pole') {
      this.giant = new GiantView(this.heartGlow);
      this.giant.group.visible = false;
      this.scene.add(this.giant.group);
    }
    this.treeGlow.intensity = this.heartGlow.intensity = 0;
    // Everything of this night is ready before the first frame, so nothing stutters on the way.
    this.renderer.setRenderTarget(this.post?.target ?? null);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.eye.set(duel ? 0 : flight.x * 0.7, flight.y + 7, -flight.s + 13);
    this.width = WIDEST;
  }

  /** The look of the land the sleigh is in. Changes slowly on a flight through several lands. */
  private enterLand(flight: Flight, fresh = false): LandLook {
    // The far distance belongs to the next land a little earlier.
    const { land, next, mix } = landAt(flight.night, flight.s + 60);
    const key = `${land} ${next} ${mix.toFixed(2)}`;
    if (!fresh && key === this.landKey) return this.landLook!;
    this.landKey = key;
    const look = (this.landLook = landBetween(land, next, mix));
    this.sky.apply(look, look.storm);
    shared.rim.value.set(look.rim);
    shared.snowColor.value.set(look.ground.snow);
    const [foot, high, aurora, moon] = shared.mirror.value as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    foot.set(look.sky.horizon);
    high.set(look.sky.middle);
    aurora.set(look.aurora.low).multiplyScalar(look.aurora.strength * (1 - look.storm));
    moon.set(look.moon.color).multiplyScalar(0.55 * (1 - look.storm));
    this.setWeather(look);
    return look;
  }

  /** How hard the storm blows, 0 to 1. */
  get storm(): number {
    return shared.blowing.value;
  }

  private letItSnow({ snowfall }: LandLook, gust: number, dt: number): void {
    // The storm ends with the morning, and people who asked for less motion get a calm one.
    const calm = this.still ? Math.max(0.75, this.dawn) : this.dawn;
    this.snowfall.update(dt, lerp(snowfall.amount, 0.25, this.dawn), lerp(snowfall.fall, 1.6, calm), gust * 2.2 + lerp(snowfall.side, 0.6, calm), snowfall.sugar);
    shared.blowing.value = clamp((snowfall.side - 1) / 14, 0, 1) * (1 - calm);
  }

  /** Every lamp in the harbour takes a part of the fog away. */
  private liftFog({ air }: Flight, land: LandLook, dt: number): void {
    if (Math.abs(air - this.air) < 0.004) return;
    this.air = damp(this.air, air, 1.6, dt);
    this.setWeather(land);
  }

  /** Light and fog between the storm of the land and the morning after it. */
  private setWeather(land: LandLook): void {
    const { dawn, moonlight, ambient } = this;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(land.fog.color).lerp(this.fogColor.set('#c98a96'), dawn);
    // Clear air around the big tree at the end.
    const clear = Math.max(dawn, this.farewell, this.air);
    // Where lamps wait for somebody to light them, it is thicker until then.
    const thick = lerp(1, 0.62, Math.max(0, -this.air));
    fog.near = lerp(land.fog.near * thick, 85, clear);
    fog.far = lerp(land.fog.far * thick, 330, clear);
    moonlight.color.set(land.moon.color).lerp(this.fogColor.set('#ffb98a'), dawn);
    moonlight.intensity = lerp(land.moon.intensity, 2.1, dawn);
    ambient.color.set(land.ambient.sky).lerp(this.fogColor.set('#ffc4c4'), dawn);
    ambient.groundColor.set(land.ambient.ground).lerp(this.fogColor.set('#6a5a8c'), dawn);
    ambient.intensity = lerp(land.ambient.intensity, 0.85, dawn);
  }

  private meetGiant(flight: Flight, land: LandLook, time: number, dt: number): void {
    const { giant } = flight;
    if (this.giant && !giant && !flight.night.giantAt) {
      // The friend from the storm has walked ahead and waits at Santa's home.
      this.giant.group.visible = flight.finish - flight.s < 330;
      if (this.giant.group.visible) this.giant.update(this.friend, flight.s, { x: GIANT_PLACE.x, z: -flight.finish - TREE_AHEAD + GIANT_PLACE.z }, time, dt);
      return;
    }
    if (flight.dawn) {
      // The sky tells how much of the night is left.
      this.dawn = damp(this.dawn, 0.9 * smoothstep(20, 0, flight.dawn.left), 2, dt);
      this.sky.storm = land.storm * (1 - this.dawn);
      this.sky.dawn = this.dawn;
      this.setWeather(land);
    }
    if (!giant || !this.giant) return;
    this.giant.group.visible = true;
    this.giant.update(giant, flight.s, { x: GIANT_PLACE.x, z: -flight.finish - TREE_AHEAD + GIANT_PLACE.z }, time, dt);
    if (!giant.warm || this.dawn === 1) return;
    this.dawn = Math.min(1, this.dawn + dt / 6);
    this.sky.storm = land.storm * (1 - this.dawn);
    this.sky.dawn = this.dawn;
    this.setWeather(land);
  }

  changeSleigh(look: SleighLook, team: Team): void {
    this.sleigh.dispose();
    this.dressed = { look, team };
    this.sleigh = new SleighView(look, team);
    this.scene.add(this.sleigh.group);
  }

  /** A picture of the scene as it is now, in a size of its own. */
  photo(width: number, height: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    this.fit(width, height, Math.min(1, this.quality.pixels));
    this.drawnAt = -Infinity;
    this.render(shared.time.value, 0, false);
    // The picture is only there until the end of this task.
    canvas.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0, width, height);
    this.resize();
    return canvas;
  }

  resize(): void {
    this.fit(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio, this.quality.pixels));
  }

  private fit(width: number, height: number, pixels: number): void {
    this.renderer.setPixelRatio(pixels);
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

  /** A race of two: another sleigh, and everything that belongs to it on the left half. */
  private pairUp(duel: Duel | null): void {
    this.second?.actors.dispose();
    this.second?.sleigh.dispose();
    this.second = null;
    this.duel = duel;
    this.actors.partner = null;
    if (!duel) return;
    const [left, right] = duel.flights;
    const actors = new Actors();
    actors.group.scale.x = -1;
    actors.onRocket = (x, y, s) => this.actors.onRocket(-x, y, s);
    actors.partner = { flight: right, isSecond: true };
    this.actors.partner = { flight: left, isSecond: false };
    const sleigh = new SleighView(otherSleigh(this.dressed.look), this.dressed.team);
    this.second = { actors, sleigh };
    this.scene.add(actors.group, sleigh.group);
  }

  /** The flight reached the tree: light it up to the share of delivered presents. */
  celebrate(share: number, rating: number, fresh: readonly Keepsake[] = []): void {
    if (!this.finale) return;
    if (fresh.length) this.finale.decorate(this.keepsakes, fresh);
    this.finale.invite(this.friends);
    this.finale.place(this.flight!.finish + TREE_AHEAD);
    this.finale.start(share, rating);
  }

  /** Nobody has seen the tree light up, because the page was put away. It shines when they come back. */
  skipCelebration(): void {
    this.finale?.skip();
    this.farewell = 1;
    if (this.landLook) this.setWeather(this.landLook);
  }

  /** `left`: of the first player in a race of two. */
  react(event: FlightEvent, left = false): void {
    const flight = this.flight!;
    const sleigh = left && this.second ? this.second.sleigh : this.sleigh;
    if (event.type === 'delivered') {
      const { x } = event;
      const { y, s, gold } = event.target;
      this.burst(x, y + 0.5, s, partyColors(event.target.id * 7 + 3), event.perfect || gold ? 90 : 45, event.perfect ? 11 : 8);
      sleigh.celebrate();
      const colors = partyColors(event.target.id * 7 + 3);
      this.fountains.push({ x, y, s, left: 1.6, colors });
      // The sleigh flies over the chimney and hides it, so the thanks go up where the player looks.
      const side = x < 0 ? -1 : 1;
      this.rockets.push({ from: { x, y, s }, to: { x: clamp(x + side * (6 + Math.random() * 3), -18, 18), y: 19.5 + Math.random() * 3, s: s + ROCKET_TIME * flight.speed + 9 }, age: 0, big: event.perfect || gold, colors });
    } else if (event.type === 'star') {
      const { x, y, s } = event.star;
      this.burst(x, y, s + 0.8, [new THREE.Color('#ffe27a'), new THREE.Color('#ffffff')], 9, 4, 0.3, flight.speed);
    } else if (event.type === 'dared') {
      const { x, y, s } = event.star;
      this.burst(x, y, s + 0.8, DARE_COLORS, 16, 6, 0.35, flight.speed);
    } else if (event.type === 'dare') {
      sleigh.celebrate();
      this.burst(flight.x, flight.y + 1, flight.s + 4, DARE_COLORS, 80, 12, 0.7, flight.speed);
    } else if (event.type === 'pickup') {
      const { x, y, s } = event.pickup;
      this.burst(x, y, s, [new THREE.Color('#ffffff'), new THREE.Color('#ff9ad0'), new THREE.Color('#8fe8ff')], 50, 8, 0.5, flight.speed);
    } else if (event.type === 'caught') {
      const { x, y, s } = event.loot;
      sleigh.celebrate();
      this.burst(x, y, s, partyColors(event.loot.id * 19 + 4), 55, 9, 0.6, flight.speed);
    } else if (event.type === 'magpie-gone' && event.points) {
      for (let i = 0; i < 4; i++) this.burst(flight.x + (i - 1.5) * 7, 18 + (i % 2) * 4, flight.s + 30, partyColors(i * 23 + 1), 70, 13, 0.9, flight.speed);
    } else if (event.type === 'wreath') {
      const { x, y, s } = event.wreath;
      for (let i = 0; i < 40; i++) {
        const angle = (i / 40) * Math.PI * 2;
        this.sparks.add({
          x: x + Math.cos(angle) * 3.9, y: y + Math.sin(angle) * 3.9, z: -s, vx: Math.cos(angle) * 5, vy: Math.sin(angle) * 5, vz: -flight.speed * 0.8,
          life: 0.9, size: 0.7, grow: 0.2, color: i % 2 ? WREATH_COLORS[0]! : WREATH_COLORS[1]!, strength: 1.4, drag: 1,
        });
      }
    } else if (event.type === 'hit') {
      this.shake = 1;
      this.burst(event.x, event.y, event.s, [new THREE.Color('#ffffff'), new THREE.Color('#a9c4ff')], 70, 10, 0.55, flight.speed * 0.7);
    } else if (event.type === 'smashed') {
      this.shake = 0.4;
      this.burst(event.hazard.x, Math.min(flight.y, 20), event.hazard.s, [new THREE.Color('#ffffff'), new THREE.Color('#ffb13c')], 110, 14, 0.6, flight.speed * 0.5);
    } else if (event.type === 'heart') {
      this.giant?.beat();
      sleigh.celebrate();
      this.burst(event.x, event.y, event.s - 8, HEART_COLORS, 60, 11, 0.8, flight.speed);
    } else if (event.type === 'warm') {
      this.shake = 0.7;
      const { giant } = flight;
      for (let i = 0; i < 5; i++) this.burst(giant!.x() + (i - 2) * 5, 14 + (i % 2) * 9, flight.s + giant!.ahead - 6, i % 2 ? HEART_COLORS : partyColors(i * 11), 90, 19, 1.1, flight.speed);
    } else if (event.type === 'stroke') {
      // The sky answers, a little more with every second.
      if (event.hit) for (let i = 0; i < (event.left > 5 ? 1 : 2); i++) firework(this.sparks, { x: Math.sign(event.x) * (i ? -1 : 1) * (12 + i * 9), y: 34 + (10 - event.left) * 1.2, z: -event.s - 45, force: 17, size: 2.2, sparks: 70, carry: flight.speed * 0.5 });
    } else if (event.type === 'crown') {
      if (event.hit) {
        sleigh.celebrate();
        for (let i = 0; i < 3; i++) this.burst(event.x, event.y, event.s - 2, CROWN_COLORS, 60, 9 + i * 5, 0.9);
      } else this.burst(event.x, event.y, event.s, [new THREE.Color('#dfe9ff')], 22, 5, 0.6);
    } else if (event.type === 'lit') {
      const { x, s } = event.buoy;
      this.burst(x, 9.5, s + 2, LAMP_COLORS, event.count === event.all ? 110 : 60, event.count === event.all ? 14 : 9, 0.6, flight.speed * 0.8);
      if (event.count === event.all) sleigh.celebrate();
    } else if (event.type === 'friend') {
      const { x, s, id } = event.snowman;
      this.burst(x, 5, s, partyColors(id * 5 + 1), 50, 8);
    } else if (event.type === 'feast') {
      this.burst(event.x, event.target.y + 0.5, event.target.s, partyColors(event.target.id * 7 + event.count), event.isFull ? 110 : 35, event.isFull ? 12 : 7);
    } else if (event.type === 'loaded') {
      sleigh.celebrate();
      const colors = partyColors(event.count * 13 + 5);
      this.burst(event.x, event.y + 0.6, event.s, colors, 60, 9, 0.6, flight.express!.speed);
    } else if (event.type === 'express') {
      const { express } = flight;
      for (let i = 0; i < CARS; i++) {
        const { x, y, s } = express!.car(i);
        this.burst(x, y + 5 + (i % 2) * 2.5, s, partyColors(i * 17 + 2), 50, 10, 0.75, flight.speed);
      }
      this.onWhistle();
    } else if (event.type === 'wasted') {
      this.burst(event.x, event.y, event.s, [new THREE.Color('#dfe9ff')], 22, 5, 0.4);
    }
  }

  render(time: number, dt: number, showAim: boolean): void {
    const { flight, world } = this;
    if (!flight || !world) return;
    shared.time.value = time;
    const land = this.enterLand(flight);
    shared.wind.value = damp(shared.wind.value, flight.gust, 3, dt);
    shared.bend.value.x = Math.sin(flight.s * 0.0021) * 0.00042;
    world.update(flight.s, false, this.view ? VIEW_BEHIND : 1);
    this.snowfall.around = this.sleigh.seenFromAround = this.view !== null;
    this.actors.update(flight, time, dt, showAim, this.portrait !== null, this.view !== null);
    const left = this.duel?.flights[0];
    if (left) this.second!.actors.update(left, time, dt, showAim, false, this.view !== null);
    const { finale } = this;
    this.liftFog(flight, land, dt);
    this.meetGiant(flight, land, time, dt);
    if (finale) {
      if (!finale.running) finale.place(flight.finish + TREE_AHEAD);
      finale.group.visible = finale.s - flight.s < 330 && (!flight.giant || flight.giant.warm) && (!flight.night.giantAt || flight.giant !== null);
      if (finale.group.visible) finale.update(time, dt, this.sparks, flight.crown, flight.time);
    }
    this.sleigh.update(
      finale?.running ? finale.sleigh(flight, flight.speed) : { x: flight.x, y: flight.y, z: -flight.s, vx: flight.vx, vy: flight.vy, speed: flight.speed },
      time, dt, this.sparks, flight.safe > 0 && flight.phase === 'flying' && !this.view, flight.comet > 0,
    );
    if (left) {
      const at = finale?.running ? finale.sleigh({ x: left.x, y: left.y + 2 }, left.speed) : { x: left.x, y: left.y, z: -left.s, vx: left.vx, vy: left.vy, speed: left.speed };
      this.second!.sleigh.update({ ...at, x: -at.x, vx: -at.vx, heading: -('heading' in at ? at.heading : 0) }, time + 1.7, dt, this.sparks, left.safe > 0 && left.phase === 'flying' && !this.view, false);
    }
    this.ghost?.update(flight, time, dt);
    this.magpie?.update(flight, time, dt);
    if (this.train?.update(flight.express!, flight.s, dt, this.sparks)) this.onWhistle();
    this.trailSnowballs(flight, dt);
    if (land === LANDS.newyear) this.celebrateFarAway(flight, dt);
    this.playFountains(dt);
    this.playRockets(flight, dt);
    this.sparks.update(dt);
    this.moveCamera(flight, time, dt);
    this.letItSnow(land, flight.gust, dt);
    this.sky.mesh.position.copy(this.camera.position);
    this.sky.shift(this.camera.position.x);
    this.moveMoonlight(flight);
    this.hurry = damp(this.hurry, flight.comet > 0 && flight.phase === 'flying' ? 1 : 0, 5, dt);
    const now = performance.now();
    if (now - this.drawnAt < (this.quality.rest ?? 0)) return;
    this.drawnAt = now;
    if (this.post) this.post.render(this.still ? 0 : this.hurry);
    else this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.world?.dispose();
    this.finale?.dispose();
    this.giant?.dispose();
    this.train?.dispose();
    this.ghost?.dispose();
    this.magpie?.dispose();
    this.post?.dispose();
    this.pairUp(null);
    this.actors.dispose();
    this.sleigh.dispose();
    this.renderer.dispose();
  }

  /** So far behind two sleighs the camera sees that many metres to each side of the middle. */
  private backFor(width: number): number {
    // It looks a little down on them, which makes them nearer than they are behind.
    return Math.max(15, width / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect) - 2);
  }

  private moveCamera(flight: Flight, time: number, dt: number): void {
    const boost = flight.comet > 0 ? 1 : 0;
    const upright = clamp(1.2 - this.camera.aspect, 0, 0.7);
    const left = this.duel?.flights[0];
    // Both sleighs of a race stay in the picture: from the middle between them, and more from behind the lower one.
    const [x, y] = left ? [(flight.x - left.x) * 0.4, lerp(Math.min(flight.y, left.y), Math.max(flight.y, left.y), 0.3)] : [flight.x, flight.y];
    this.eye.x = damp(this.eye.x, x * 0.78, 7, dt);
    this.eye.y = damp(this.eye.y, y * 0.82 + 12 + upright * 3 + (left ? 1.5 + upright * 6 : 0), 6, dt);
    if (left) {
      // Quickly away when one flies out to the edge, slowly back.
      const width = clamp(Math.max(flight.x, left.x) + 4, 13, WIDEST);
      this.width = this.still ? WIDEST : damp(this.width, width, width > this.width ? 7 : 2, dt);
    }
    const back = left ? this.backFor(this.width) : 12.5 + upright * 5 - boost * 1.5;
    this.eye.z = -flight.s + back;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const rattle = this.still ? 0 : this.shake * this.shake * 0.8;
    this.camera.position.set(
      this.eye.x + Math.sin(time * 61) * rattle,
      this.eye.y + Math.sin(time * 73) * rattle,
      this.eye.z,
    );
    this.look.set(x * 0.62, this.eye.y - 13, -flight.s - 26);
    // The two of a race steer to different sides.
    this.camera.up.set(this.still || left ? 0 : Math.sin(-clamp(flight.vx / 19, -1, 1) * 0.045), 1, 0);
    if (this.finale?.running) {
      // Glide to a place from where the whole tree is visible.
      if (this.farewell < 1) {
        this.farewell = Math.min(1, this.farewell + dt / 3.2);
        this.setWeather(this.landLook!);
      }
      const t = smoothstep(0, 1, this.farewell);
      const treeZ = -this.finale.s;
      const back = 52 + upright * 50;
      this.camera.position.lerp(this.spot.set(Math.sin(time * 0.12) * 5, 13, treeZ + back), t);
      this.look.lerp(this.spot.set(lerp(12, 0, clamp(upright * 3, 0, 1)), 17 + upright * -30, treeZ), t);
      this.camera.up.set(0, 1, 0);
      if (this.treeFrame) {
        const { width, height } = this.treeFrame;
        const slope = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 2;
        const far = Math.max(TREE_ROOM.width / (slope * this.camera.aspect * width), TREE_ROOM.height / (slope * height));
        this.camera.position.set(Math.sin(time * 0.12) * far * 0.1, 15, treeZ + far);
        this.look.set(0, 19, treeZ);
        this.centre(this.treeFrame, 1);
      }
    }
    // From the sleigh to the tree is a cut, not a glide: both want another part of the window.
    this.closeness = this.treeFrame ? 0 : damp(this.closeness, this.portrait ? 1 : 0, 4, dt);
    if (this.closeness <= 0.001) this.lamp.intensity = 0;
    if (this.closeness > 0.001) {
      this.framed = this.portrait ?? this.framed;
      const { framed, camera } = this;
      const angle = 0.95 + Math.sin(time * 0.35) * 0.4;
      // So far away that the sleigh, and its team when one is chosen, fill the free part of the window.
      const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const half = framed.team ? { width: 5.6, height: 2.7 } : { width: 4.6, height: 2.6 };
      this.far = damp(this.far, Math.max(half.width / (slope * camera.aspect * framed.width), half.height / (slope * framed.height)), 5, dt);
      const x = flight.x;
      const z = -flight.s - (framed.team ? 2.7 : 1.6);
      const y = flight.y + 0.4;
      camera.position.lerp(this.spot.set(x + Math.sin(angle) * this.far, y + 0.24 * this.far, z + Math.cos(angle) * this.far), this.closeness);
      this.look.lerp(this.spot.set(x, y, z), this.closeness);
      this.centre(framed, this.closeness);
      this.camera.up.set(0, 1, 0);
      // In a wide window the camera comes closer, and its lamp must not blind.
      this.lamp.intensity = this.closeness * 55 * Math.min(1, (this.far / LAMP_FAR) ** 1.4);
      this.lamp.position.copy(this.camera.position).y += 3;
    } else if (this.camera.view?.enabled && !this.treeFrame) {
      this.camera.clearViewOffset();
    }
    if (this.view) this.goAround(flight, this.view);
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
  }

  private goAround(flight: Flight, { turn, lift, far }: View): void {
    const target = this.look.set(flight.x, flight.y + 0.5, -flight.s - 1.5);
    const flat = Math.cos(lift) * far;
    // Not into the hills beside the valley and not under the snow.
    this.camera.position.set(clamp(target.x + Math.sin(turn) * flat, -27, 27), Math.max(2.5, target.y + Math.sin(lift) * far), target.z + Math.cos(turn) * flat);
    this.camera.up.set(0, 1, 0);
  }

  /** Moves the middle of the picture into the middle of a free part of the window. */
  private centre(part: { x: number; y: number; width: number; height: number }, share: number): void {
    const { innerWidth: width, innerHeight: height } = window;
    this.camera.setViewOffset(width, height, (0.5 - part.x - part.width / 2) * width * share, (0.5 - part.y - part.height / 2) * height * share, width, height);
  }

  private moveMoonlight(flight: Flight): void {
    // Whole texels only, otherwise the edges of shadows crawl.
    const texel = (SHADOW_SIZE * 2) / 2048;
    const z = Math.round((-flight.s - 30) / texel) * texel;
    this.moonlight.target.position.set(0, 0, z);
    // A camera that looks around sees more than the way ahead.
    const { camera } = this.moonlight.shadow;
    const size = this.view ? VIEW_SHADOW : SHADOW_SIZE;
    if (camera.right !== size) {
      camera.left = camera.bottom = -size;
      camera.right = camera.top = size;
      camera.updateProjectionMatrix();
    }
    this.moonlight.position.copy(SKY_LIGHT).multiplyScalar(100).add(this.moonlight.target.position);
  }

  /** The whole town lets off fireworks. They stay high and at the sides, where nobody has to steer. */
  private celebrateFarAway(flight: Flight, dt: number): void {
    this.untilFirework -= dt;
    if (this.untilFirework > 0 || this.finale?.running) return;
    this.untilFirework = this.still ? 2.6 : 0.5 + Math.random() * 0.8;
    const side = Math.random() < 0.5 ? -1 : 1;
    firework(this.sparks, { x: side * (22 + Math.random() * 75), y: 62 + Math.random() * 26, z: -flight.s - 150 - Math.random() * 50, force: 24, size: 3.4, sparks: 70, carry: flight.speed * 0.5 });
  }

  private trailSnowballs(flight: Flight, dt: number): void {
    for (const { x, y, s } of flight.snowballs) {
      if (Math.random() > dt * 70) continue;
      this.sparks.add({
        x: x + (Math.random() - 0.5) * 0.6, y: y + (Math.random() - 0.5) * 0.6, z: -s - 0.8,
        life: 0.55, size: 1, grow: 0.2, color: DANGER, strength: 1.1,
      });
    }
  }

  /** Sparks keep rising from a chimney for a moment, so the house stays happy while it is in view. */
  private playFountains(dt: number): void {
    for (const { x, y, s, left, colors } of this.fountains) {
      const count = Math.floor(dt * 70 * left + Math.random());
      for (let i = 0; i < count; i++) {
        this.sparks.add({
          x: x + (Math.random() - 0.5) * 0.7, y, z: -s + (Math.random() - 0.5) * 0.7,
          vx: (Math.random() - 0.5) * 4, vy: 7 + Math.random() * 6, vz: (Math.random() - 0.5) * 4,
          life: 0.9 + Math.random() * 0.6, size: 0.55, grow: 0.2, color: colors[i % colors.length]!, strength: 1.4, gravity: 13, drag: 0.4,
        });
      }
    }
    this.fountains = this.fountains.filter((fountain) => (fountain.left -= dt) > 0);
  }

  private playRockets(flight: Flight, dt: number): void {
    // In a pause the rocket stands still. Its sparks must not pile up on one spot.
    if (dt === 0) return;
    for (const rocket of this.rockets) {
      const { from, to, colors, big } = rocket;
      rocket.age += dt;
      const t = Math.min(1, rocket.age / ROCKET_TIME);
      const x = lerp(from.x, to.x, t);
      const y = lerp(from.y, to.y, 1 - (1 - t) ** 2);
      const s = lerp(from.s, to.s, t);
      const count = Math.floor(dt * 120 + Math.random());
      for (let i = 0; i < count; i++) this.sparks.add({ x, y: y - i * 0.4, z: -s, life: 0.4, size: 0.9, grow: 0.1, color: colors[Math.floor(Math.random() * colors.length)]!, strength: 1.6 });
      if (t === 1) this.burst(x, y, s, colors, big ? 90 : 45, big ? 13 : 9, big ? 0.95 : 0.8, flight.speed);
    }
    this.rockets = this.rockets.filter(({ age }) => age < ROCKET_TIME);
  }

  private burst(x: number, y: number, s: number, colors: readonly THREE.Color[], count: number, force: number, size = 0.5, carry = 0): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const lift = Math.random() * 2 - 0.6;
      const speed = force * (0.35 + Math.random() * 0.65);
      const flat = Math.sqrt(Math.max(0, 1 - (lift / 1.4) ** 2));
      const [vx, vy, vz] = [Math.cos(angle) * flat * speed, lift * speed, Math.sin(angle) * flat * speed];
      // Already a little apart, because all sparks in one spot are a white flash.
      this.sparks.add({
        x: x + vx * 0.07, y: y + vy * 0.07, z: -s + vz * 0.07, vx, vy, vz: vz - carry,
        life: 0.6 + Math.random() * 0.9, size: size * (0.7 + Math.random() * 0.9), grow: 0.1,
        color: colors[i % colors.length]!, strength: 1.3, gravity: 7, drag: 1.6,
      });
    }
  }
}

