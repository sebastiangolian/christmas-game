import * as THREE from 'three';
import { CAR, CARS, WAGONS, type Express } from '../game/express';
import type { Night } from '../game/nights';
import { hasTrack, trackEnd, trackX, trackY } from '../game/track';
import { Builder } from './builder';
import { solidMaterial } from './materials';
import { present, star } from './models/props';
import type { Sparks } from './points';

const FAIRY = ['#ff4b4b', '#ffd34d', '#58e07c', '#5aa8ff'];
const SNOW: [string, string] = ['#c9d9ff', '#ffffff'];
const COACHES = ['#a8323c', '#2f6b4f', '#35528f'];

const wheels = (b: Builder, places: readonly number[], radius: number): void => {
  for (const z of places) {
    for (const side of [-1, 1]) {
      b.tube(radius, radius, 0.16, { paint: '#2a2f45', at: [side * 0.95, radius, z], turn: [0, 0, Math.PI / 2], snow: 0 }, 14);
      b.tube(radius * 0.35, radius * 0.35, 0.2, { paint: '#ffcf5a', at: [side * 0.98, radius, z], turn: [0, 0, Math.PI / 2], snow: 0 }, 8);
    }
  }
};

/** All cars look along -z, the way they drive. */
const engine = (): THREE.BufferGeometry => {
  const b = new Builder();
  wheels(b, [-1.9, -0.6, 0.7], 0.55);
  wheels(b, [-2.9], 0.36);
  b.box(2, 0.35, 6, { paint: '#23283c', at: [0, 0.95, 0], snow: 0 });
  b.tube(0.92, 0.92, 3.9, { paint: '#1f5a41', at: [0, 1.95, -1], turn: [Math.PI / 2, 0, 0], snow: 0.8 }, 18);
  for (const z of [-2.4, -1.1, 0.2]) b.ring(0.94, 0.06, { paint: '#ffcf5a', at: [0, 1.95, z], snow: 0, glow: 0.2 }, 20);
  b.tube(0.95, 0.95, 0.12, { paint: '#23283c', at: [0, 1.95, -2.98], turn: [Math.PI / 2, 0, 0], snow: 0 }, 18);
  b.tube(0.42, 0.26, 1.1, { paint: '#23283c', at: [0, 3.25, -2.3], snow: 0 }, 12);
  b.ring(0.42, 0.07, { paint: '#ffcf5a', at: [0, 3.8, -2.3], turn: [Math.PI / 2, 0, 0], snow: 0 }, 14);
  b.ball(0.38, { paint: '#ffcf5a', at: [0, 2.9, -0.9], snow: 0, glow: 0.2 }, 10);
  b.box(2.1, 2.3, 1.9, { paint: '#a8323c', at: [0, 2.2, 1.9], snow: 0 });
  b.block(2.6, 0.32, 2.5, 0.14, { paint: SNOW, at: [0, 3.5, 1.9] });
  for (const side of [-1, 1]) b.box(0.08, 0.85, 1.1, { paint: '#ffc561', at: [side * 1.05, 2.6, 1.9], glow: 1.4 });
  b.ball(0.34, { paint: '#fff3c0', at: [0, 2.75, -3.05], glow: 4 }, 10);
  // Snow plough, wreath and star on the front.
  b.add(new THREE.ConeGeometry(1.35, 0.9, 4, 1), { paint: '#c8d4ee', at: [0, 0.55, -3.1], turn: [-0.5, Math.PI / 4, 0], snow: 0 });
  b.ring(0.55, 0.16, { paint: ['#1f6a3c', '#4fc07a'], at: [0, 1.85, -3.1], snow: 0.4 }, 14);
  star(b, [0, 1.85, -3.2], 0.3);
  b.lights([[-1.05, 3.35, 0.9], [-0.95, 2.5, -2.9]], 9, FAIRY, 0.09, 0.3);
  b.lights([[1.05, 3.35, 0.9], [0.95, 2.5, -2.9]], 9, FAIRY, 0.09, 0.3);
  return b.build().geometry;
};

const coach = (color: string): THREE.BufferGeometry => {
  const b = new Builder();
  wheels(b, [-1.9, 1.9], 0.42);
  b.box(2.2, 2.1, 5.6, { paint: color, at: [0, 1.95, 0], snow: 0 });
  b.box(2.26, 0.16, 5.66, { paint: '#ffcf5a', at: [0, 1.45, 0], snow: 0 });
  b.block(2.7, 0.42, 6, 0.18, { paint: SNOW, at: [0, 3.15, 0] });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      b.box(0.08, 0.86, 0.92, { paint: ['#ffc561', '#ffe9b0'], at: [side * 1.1, 2.2, -2.05 + i * 1.37], glow: 1.35 });
      // Somebody sits behind most windows.
      if ((i + color.length) % 3) b.ball(0.2, { paint: '#5b3440', at: [side * 1.13, 2.06, -2.05 + i * 1.37], scale: [0.3, 1.2, 1], glow: 0.05 }, 7);
    }
    b.lights([[side * 1.28, 2.98, -2.9], [side * 1.28, 2.98, 2.9]], 13, FAIRY, 0.09);
  }
  b.box(0.4, 0.25, 0.9, { paint: '#23283c', at: [0, 0.75, 3.1], snow: 0 });
  return b.build().geometry;
};

/** An open car with straw. It waits for a present. */
const cargo = (): THREE.BufferGeometry => {
  const b = new Builder();
  wheels(b, [-1.9, 1.9], 0.42);
  b.box(2.5, 0.3, 5.6, { paint: '#5b3440', at: [0, 1, 0], snow: 0 });
  for (const side of [-1, 1]) {
    b.box(0.18, 1.15, 5.6, { paint: ['#7a4a32', '#a9764c'], at: [side * 1.2, 1.6, 0], snow: 0.4 });
    b.box(2.5, 1.15, 0.18, { paint: ['#7a4a32', '#a9764c'], at: [0, 1.6, side * 2.75], snow: 0.4 });
    b.box(0.24, 0.16, 5.7, { paint: '#ffcf5a', at: [side * 1.2, 2.2, 0], snow: 0, glow: 0.3 });
    b.lights([[side * 1.34, 2.05, -2.7], [side * 1.34, 2.05, 2.7]], 11, FAIRY, 0.1);
  }
  b.box(2.2, 0.3, 5.3, { paint: '#ffcf7a', at: [0, 1.4, 0], snow: 0, glow: 0.35 });
  return b.build().geometry;
};

/** What lies in the car after a good throw. */
const cargoLoad = (): THREE.BufferGeometry => {
  const b = new Builder();
  present(b, [0, 1.5, 0], 1.55, '#e2304a', '#ffe27a', 0.3);
  present(b, [-0.25, 1.5, 1.6], 1.05, '#3f7fe8', '#ffffff', 0.8);
  present(b, [0.3, 1.5, -1.55], 1.15, '#2f9f62', '#ffd34d', 1.2);
  return b.build().geometry;
};

/** Draws the Christmas express where the rules say it is. */
export class Train {
  readonly group = new THREE.Group();
  private readonly cars: THREE.Mesh[] = [];
  private readonly loads = new Map<number, THREE.Mesh>();
  private readonly material = solidMaterial({ snow: 0.9, roughness: 0.55 });
  private readonly steam = new THREE.Color('#aebbe0');
  private readonly steamEnd = new THREE.Color('#3c4a78');
  private owed = 0;
  private near = false;

  constructor(private readonly night: Night) {
    const add = (shape: THREE.BufferGeometry): THREE.Mesh => {
      const mesh = new THREE.Mesh(shape, this.material);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    };
    for (let i = 0; i < CARS; i++) {
      const open = WAGONS.some((wagon) => wagon === i);
      const car = add(i === 0 ? engine() : open ? cargo() : coach(COACHES[i >> 1]!));
      if (open) {
        const load = add(cargoLoad());
        this.loads.set(i, load);
        car.add(load);
      }
      this.cars.push(car);
      this.group.add(car);
    }
  }

  /** Returns true at the moment to blow the whistle: the sleigh comes close from behind. */
  update(express: Express, sleighS: number, dt: number, sparks: Sparks): boolean {
    const near = express.s - sleighS < 85;
    const whistle = near && !this.near;
    this.near = near;
    const visible = express.inView(sleighS);
    this.group.visible = visible;
    if (!visible) return false;
    const end = trackEnd(this.night);
    this.cars.forEach((car, i) => {
      const s = express.s - i * CAR;
      car.position.set(trackX(s), trackY(s) + 0.12 + Math.sin(s * 1.9) * 0.02, -s);
      car.rotation.set(Math.atan2(trackY(s + 2) - trackY(s - 2), 4), -Math.atan2(trackX(s + 2) - trackX(s - 2), 4), 0, 'YXZ');
      // Inside the tunnel nothing is left to see.
      car.visible = s > 0 && s < end + 4;
    });
    this.loads.forEach((load, i) => (load.visible = express.loaded.has(i)));
    const chimney = express.s + 2.3;
    if (chimney > end) return whistle;
    this.owed += dt * 16;
    for (; this.owed > 1; this.owed--) {
      sparks.add({
        x: trackX(chimney) + (Math.random() - 0.5) * 0.3, y: trackY(chimney) + 4, z: -chimney,
        vx: (Math.random() - 0.5) * 0.8, vy: 3.2 + Math.random(), vz: 0, life: 1.7 + Math.random() * 0.8, size: 1.5, grow: 3.2,
        color: this.steam, fade: this.steamEnd, strength: 0.2, drag: 0.7,
      });
    }
    return whistle;
  }

  dispose(): void {
    this.cars.forEach((car) => car.geometry.dispose());
    this.loads.forEach((load) => load.geometry.dispose());
    this.material.dispose();
    this.group.removeFromParent();
  }
}

/** A snowy hill with a stone gate. The hill begins behind the gate, otherwise its snow would fill the opening. */
const tunnel = (b: Builder, s: number): void => {
  const x = trackX(s);
  const y = trackY(s);
  const dark = { paint: '#070b1c', snow: 0, glow: 0.01 } as const;
  b.ball(8, { paint: SNOW, at: [x + 3.2, y - 0.6, -s - 11.4], scale: [1.15, 0.98, 1.1] }, 24);
  b.ball(5, { paint: SNOW, at: [x + 10, y - 0.8, -s - 11], scale: [1.2, 0.8, 1.2] }, 18);
  // The tube between the gate and the hill, with snow on its back.
  b.add(new THREE.CylinderGeometry(2.6, 2.6, 7, 18), { paint: '#8d93b2', at: [x, y + 3.1, -s - 4], turn: [Math.PI / 2, 0, 0], snow: 0.9 });
  for (const side of [-1, 1]) b.box(0.9, 3.4, 7, { paint: '#7a7f9c', at: [x + side * 2.3, y + 1.6, -s - 3.2], snow: 0 });
  b.add(new THREE.TorusGeometry(2.3, 0.5, 6, 16, Math.PI), { paint: '#8d93b2', at: [x, y + 3.2, -s + 0.2], snow: 0.9 });
  b.add(new THREE.CylinderGeometry(2.25, 2.25, 0.2, 18), { ...dark, at: [x, y + 3.1, -s - 0.35], turn: [Math.PI / 2, 0, 0] });
  b.box(4.2, 3.4, 0.2, { ...dark, at: [x, y + 1.5, -s - 0.35] });
  b.lights(Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 8) * Math.PI) * 2.9, y + 3.2 + Math.sin((i / 8) * Math.PI) * 2.9, -s + 0.6] as const), 15, FAIRY, 0.15);
  star(b, [x, y + 6.9, -s + 0.3], 0.6);
};

/** Rails and sleepers of one part of the valley. */
export const trackShape = (night: Night, start: number, length: number): THREE.BufferGeometry | null => {
  if (!hasTrack(night, start)) return null;
  const b = new Builder();
  const step = 4;
  for (let s = start; s < start + length; s += step) {
    const [x0, x1, y0, y1] = [trackX(s), trackX(s + step), trackY(s), trackY(s + step)];
    const turn = -Math.atan2(x1 - x0, step);
    const pitch = Math.atan2(y1 - y0, step);
    const middle = [(x0 + x1) / 2, (y0 + y1) / 2 + 0.06, -(s + step / 2)] as const;
    for (const side of [-0.95, 0.95]) {
      b.box(0.14, 0.16, Math.hypot(step, x1 - x0) + 0.06, { paint: '#9fb0dc', at: [middle[0] + side * Math.cos(turn), middle[1], middle[2] - side * Math.sin(turn)], turn: [pitch, turn, 0], snow: 0, glow: 0.06 });
    }
    for (const part of [0.15, 0.4, 0.65, 0.9]) {
      const at = s + part * step;
      b.box(2.7, 0.14, 0.42, { paint: '#5b3d2e', at: [trackX(at), trackY(at) - 0.06, -at], turn: [0, turn, 0], snow: 0.3 });
    }
  }
  if (start + length === trackEnd(night)) tunnel(b, start + length);
  return b.build().geometry;
};
