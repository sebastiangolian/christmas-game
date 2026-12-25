import * as THREE from 'three';
import type { Random } from '../../core/random';
import type { Builder } from '../builder';
import { present, star } from './props';

/** Decorations of the North Pole, where Santa and the elves live and work. */
export type ToyKind = 'workshop' | 'nutcracker' | 'northPole' | 'teddy' | 'blocks' | 'bauble' | 'elves' | 'penguins' | 'skyLanterns';

const FAIRY = ['#ff4b4b', '#ffd34d', '#58e07c', '#5aa8ff', '#ff7ae0'];
const SNOW: [string, string] = ['#c9d9ff', '#ffffff'];
const WARM: [string, string] = ['#ffc561', '#ffe9b0'];
const GOLD: [string, string] = ['#c98a1f', '#ffe08a'];

/** A cog wheel that turns, facing the player. */
const cog = (b: Builder, at: [number, number, number], radius: number, color: string, speed: number): void => {
  const [x, y, z] = at;
  // The axis of a turning part is the middle of its model, so cogs beside the middle stand still.
  const spin = x === 0 ? { spin: [0, speed, y] as const } : {};
  b.tube(radius, radius, 0.4, { paint: color, at, turn: [Math.PI / 2, 0, 0], snow: 0, glow: 0.12, ...spin }, 20);
  b.tube(radius * 0.35, radius * 0.35, 0.6, { paint: GOLD, at, turn: [Math.PI / 2, 0, 0], snow: 0, glow: 0.3, ...spin }, 12);
  const teeth = Math.round(radius * 6);
  for (let i = 0; i < teeth; i++) {
    const angle = (i / teeth) * Math.PI * 2;
    b.box(0.42, 0.42, 0.4, { paint: color, at: [x + Math.cos(angle) * radius * 1.08, y + Math.sin(angle) * radius * 1.08, z], turn: [0, 0, angle], snow: 0, glow: 0.12, ...spin });
  }
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    b.ball(0.14, { paint: '#fff1d8', at: [x + Math.cos(angle) * radius * 0.7, y + Math.sin(angle) * radius * 0.7, z + 0.24], glow: 2.4, ...spin }, 6);
  }
};

const roof = (b: Builder, width: number, depth: number, y: number, rise: number, color: string): void => {
  const half = width / 2 + 0.7;
  const slope = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    b.box(slope, 0.3, depth + 1.2, { paint: color, at: [(side * half) / 2, y + rise / 2, 0], turn: [0, 0, -side * angle], snow: 0 });
    b.block(slope * 0.98, 0.7, depth + 1.4, 0.3, { paint: SNOW, at: [side * (half / 2 + 0.2), y + rise / 2 + 0.45, 0], turn: [0, 0, -side * angle] });
    b.lights([[side * half, y - 0.1, depth / 2 + 0.75], [side * 0.2, y + rise, depth / 2 + 0.75]], Math.round(slope * 1.6), FAIRY, 0.15);
  }
  const triangle = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, rise * (width / 2 / half))]);
  b.add(new THREE.ExtrudeGeometry(triangle, { depth, bevelEnabled: false }), { paint: '#a92c38', at: [0, y, -depth / 2], snow: 0 });
};

const arched = (b: Builder, x: number, y: number, z: number, wide: number, high: number): void => {
  b.box(wide + 0.4, high, 0.16, { paint: '#fff1de', at: [x, y, z], snow: 0 });
  b.tube(wide / 2 + 0.2, wide / 2 + 0.2, 0.16, { paint: '#fff1de', at: [x, y + high / 2, z], turn: [Math.PI / 2, 0, 0], snow: 0 }, 16);
  b.box(wide, high, 0.2, { paint: WARM, at: [x, y, z + 0.02], glow: 1.15 });
  b.tube(wide / 2, wide / 2, 0.2, { paint: '#ffe9b0', at: [x, y + high / 2, z + 0.02], turn: [Math.PI / 2, 0, 0], glow: 1.15 }, 16);
  b.box(0.1, high + wide / 2, 0.1, { paint: '#fff1de', at: [x, y + wide / 4, z + 0.14], snow: 0 });
  b.box(wide, 0.1, 0.1, { paint: '#fff1de', at: [x, y + 0.2, z + 0.14], snow: 0 });
};

/** Santa's home behind the last tree of the journey. */
export const santasHome = (b: Builder): void => {
  b.box(26, 10, 12, { paint: ['#8f1f2e', '#c23a42'], at: [0, 5, 0], snow: 0 });
  roof(b, 26, 12, 10, 9, '#4b2030');
  for (const x of [-18, 18]) {
    b.tube(4.4, 4.6, 14, { paint: ['#8f1f2e', '#c23a42'], at: [x, 7, 0], snow: 0 }, 18);
    b.add(new THREE.ConeGeometry(5.8, 9, 18), { paint: ['#1f6a4a', '#2f9f62'], at: [x, 18.4, 0], snow: 0.6 });
    star(b, [x, 24, 0], 1.3, '#ffe27a', 2);
    b.halo([x, 24, 0], '#ffe27a', 8);
    for (const y of [4, 9.4]) for (const turn of [-0.6, 0.1, 0.8]) b.box(1.4, 2.2, 0.2, { paint: WARM, at: [x + Math.sin(turn) * 4.6, y, Math.cos(turn) * 4.6], turn: [0, turn, 0], glow: 1.2 });
    b.lights(Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 8) * Math.PI * 2) * 5.4, 13.9, Math.sin((i / 8) * Math.PI * 2) * 5.4] as const), 26, FAIRY, 0.2);
  }
  for (const x of [-9.5, -5, 5, 9.5]) arched(b, x, 5.6, 6.1, 2.2, 3.4);
  arched(b, 0, 12.4, 6.1, 3.2, 2.6);
  b.box(5, 6.4, 0.4, { paint: '#fff1de', at: [0, 3.2, 6.1], snow: 0 });
  for (const side of [-1, 1]) b.box(2.1, 5.8, 0.4, { paint: '#1f6a4a', at: [side * 1.1, 2.9, 6.25], snow: 0 });
  b.ring(0.9, 0.3, { paint: ['#1f6a3c', '#4fc07a'], at: [0, 4.2, 6.55], snow: 0.3 }, 16);
  b.lights([[-13, 10, 6.8], [13, 10, 6.8]], 40, FAIRY, 0.2, 0.8);
  b.box(2.4, 6, 2.4, { paint: ['#7c3b34', '#a4523f'], at: [7, 17, -2], snow: 0 });
  b.block(3, 0.7, 3, 0.25, { paint: SNOW, at: [7, 20.2, -2] });
  b.halo([0, 6, 8], '#ffb45e', 26);
};

/** The clock of the town at midnight, behind the tree of New Year's Eve. */
export const midnightClock = (b: Builder): void => {
  b.box(9, 40, 9, { paint: ['#3a2a5c', '#7a5f9c'], at: [0, 20, 0], snow: 0 });
  for (const y of [6, 14, 22, 37.5]) b.box(10, 0.7, 10, { paint: GOLD, at: [0, y, 0], snow: 0.6, glow: 0.12 });
  for (const y of [9.5, 17.5]) for (const x of [-2.5, 0, 2.5]) arched(b, x, y, 4.5, 1.1, 2.6);
  b.tube(5, 5, 0.6, { paint: GOLD, at: [0, 30, 4.5], turn: [Math.PI / 2, 0, 0], snow: 0, glow: 0.3 }, 36);
  b.tube(4.4, 4.4, 0.7, { paint: ['#ffe9b0', '#fff8e0'], at: [0, 30, 4.6], turn: [Math.PI / 2, 0, 0], glow: 0.85 }, 36);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    b.box(i % 3 ? 0.25 : 0.45, i % 3 ? 0.7 : 1.1, 0.2, { paint: '#2a1a3c', at: [Math.sin(angle) * 3.6, 30 + Math.cos(angle) * 3.6, 5], turn: [0, 0, -angle], glow: 0.001 });
  }
  // Both hands are at the top.
  b.box(0.5, 2.6, 0.2, { paint: '#2a1a3c', at: [0, 31.1, 5.05], glow: 0.001 });
  b.box(0.26, 3.7, 0.2, { paint: '#c01d38', at: [0, 31.6, 5.15], glow: 0.001 });
  b.add(new THREE.ConeGeometry(7.6, 12, 4), { paint: ['#2c1c50', '#5a3f86'], at: [0, 44, 0], turn: [0, Math.PI / 4, 0], snow: 0.7 });
  star(b, [0, 51, 0], 1.6, '#ffe27a', 2);
  b.halo([0, 51, 0], '#ffe27a', 10).halo([0, 30, 6], '#ffd98a', 17);
  for (const side of [-1, 1]) b.lights([[side * 4.8, 38, 4.8], [0, 50, 0.4]], 12, FAIRY, 0.22);
};

export const TOYS: Record<ToyKind, { variants: number; make: (b: Builder, random: Random) => void }> = {
  /** Paper lanterns that rise into the sky on New Year's Eve. */
  skyLanterns: {
    variants: 4,
    make: (b, r) => {
      for (let i = 0; i < 6; i++) {
        const at: [number, number, number] = [r.range(-9, 9), r.range(13, 42), r.range(-9, 9)];
        const paper = r.pick([['#ff7a2e', '#ffd98a'], ['#ff5a4a', '#ffc08a'], ['#ffb03c', '#fff0b8']] as const);
        b.tube(0.95, 0.7, 1.9, { paint: [paper[0], paper[1]], at, glow: 1.05, sway: 0.7, snow: 0 }, 10);
        b.ball(0.95, { paint: paper[1], at: [at[0], at[1] + 0.95, at[2]], scale: [1, 0.45, 1], glow: 0.9, sway: 0.7, snow: 0 }, 10);
        b.ring(0.7, 0.07, { paint: '#5b2a1c', at: [at[0], at[1] - 0.95, at[2]], turn: [Math.PI / 2, 0, 0], sway: 0.7, snow: 0 }, 10);
        b.halo(at, '#ff9a3c', 5.5);
      }
    },
  },
  /** Where the presents are made. */
  workshop: {
    variants: 3,
    make: (b, r) => {
      const wall = r.pick([['#8f1f2e', '#c23a42'], ['#1f5a48', '#2f8a66'], ['#2b3f86', '#4868bc']] as const);
      const wide = r.range(14, 17);
      b.box(wide, 7, 9, { paint: [wall[0], wall[1]], at: [0, 3.5, 0], snow: 0 });
      roof(b, wide, 9, 7, 5, '#3a2440');
      for (const x of [-wide * 0.36, -wide * 0.2, wide * 0.2, wide * 0.36]) arched(b, x, 2.6, 4.55, 1.5, 1.9);
      b.box(2.8, 3.6, 0.3, { paint: '#fff1de', at: [0, 1.8, 4.55], snow: 0 });
      b.box(2.3, 3.2, 0.34, { paint: WARM, at: [0, 1.6, 4.6], glow: 1.3 });
      cog(b, [0, 7.8, 4.9], 1.9, '#e0a63c', 0.8);
      cog(b, [2.75, 6.1, 4.8], 0.85, '#c96a3c', 0);
      cog(b, [-2.75, 6.1, 4.8], 0.85, '#7fa8d8', 0);
      for (const side of [-1, 1]) {
        b.tube(0.75, 0.85, 5, { paint: ['#7c3b34', '#a4523f'], at: [side * wide * 0.3, 11, -1.5], snow: 0 }, 12);
        b.tube(1, 0.85, 0.6, { paint: SNOW, at: [side * wide * 0.3, 13.6, -1.5] }, 12);
        for (const y of [10.4, 12]) b.ring(0.84, 0.13, { paint: '#ffd34d', at: [side * wide * 0.3, y, -1.5], turn: [Math.PI / 2, 0, 0], glow: 0.6, snow: 0 }, 14);
      }
      present(b, [wide * 0.36, 0, 6.2], 1.5, '#e2304a', '#ffe27a', 0.4);
      present(b, [wide * 0.36 - 1.9, 0, 6.6], 1.1, '#3f7fe8', '#ffd34d', 1);
      present(b, [-wide * 0.36, 0, 6.4], 1.3, '#2f9f62', '#fff6ec', 0.8);
      b.halo([0, 2.4, 5.4], '#ffb45e', 14);
    },
  },
  /** A wooden guard beside the red carpet. */
  nutcracker: {
    variants: 2,
    make: (b, r) => {
      const coat = r.pick(['#c22a3c', '#2f4fa8']);
      b.tube(1.05, 1.15, 0.6, { paint: '#fff1de', at: [0, 0.3, 0] }, 16);
      for (const side of [-1, 1]) {
        b.tube(0.27, 0.3, 1.5, { paint: '#f4ecdf', at: [side * 0.36, 1.35, 0], snow: 0 }, 9);
        b.tube(0.32, 0.34, 0.5, { paint: '#1c1c28', at: [side * 0.36, 0.8, 0.06], snow: 0 }, 9);
        b.tube(0.2, 0.22, 1.5, { paint: coat, at: [side * 0.92, 2.75, 0], turn: [0, 0, side * 0.12], snow: 0 }, 8);
        b.ball(0.21, { paint: '#ffffff', at: [side * 1, 1.95, 0], snow: 0 }, 8);
        b.tube(0.42, 0.24, 0.2, { paint: GOLD, at: [side * 0.84, 3.5, 0], snow: 0.3, glow: 0.2 }, 10);
        b.ball(0.09, { paint: '#1c1c28', at: [side * 0.22, 4.28, 0.52], glow: 0.001 }, 6);
        b.ball(0.13, { paint: '#ff7a8a', at: [side * 0.36, 4.06, 0.46], glow: 0.2 }, 6);
      }
      b.tube(0.72, 0.62, 1.6, { paint: coat, at: [0, 2.85, 0], snow: 0 }, 14);
      b.tube(0.66, 0.66, 0.2, { paint: '#ffd34d', at: [0, 2.15, 0], snow: 0, glow: 0.3 }, 14);
      for (const y of [2.5, 2.85, 3.2]) b.box(0.8, 0.09, 0.1, { paint: '#ffd34d', at: [0, y, 0.68], glow: 0.4 });
      b.tube(0.56, 0.52, 1.05, { paint: '#f0b790', at: [0, 4.15, 0], snow: 0 }, 14);
      b.box(0.62, 0.42, 0.2, { paint: '#ffffff', at: [0, 3.72, 0.5], snow: 0 });
      b.box(0.8, 0.12, 0.14, { paint: '#5b3440', at: [0, 3.98, 0.56], snow: 0 });
      b.tube(0.62, 0.55, 1.3, { paint: '#1c1c28', at: [0, 5.3, 0] }, 14);
      b.tube(0.64, 0.64, 0.16, { paint: '#ffd34d', at: [0, 4.75, 0], snow: 0, glow: 0.4 }, 14);
      star(b, [0, 5.35, 0.6], 0.24);
      b.ball(0.24, { paint: '#ff4b6b', at: [0, 6.15, 0], glow: 0.4 }, 8);
      // He holds a lantern, so he works as a street lamp too.
      b.ball(0.26, { paint: '#ffc04a', at: [1.02, 1.55, 0.2], glow: 3 }, 8);
      b.halo([1.02, 1.55, 0.2], '#ffb45e', 5);
    },
  },
  northPole: {
    variants: 1,
    make: (b) => {
      b.tube(2.2, 2.6, 0.9, { paint: SNOW, at: [0, 0.3, 0] }, 18);
      for (let i = 0; i < 12; i++) b.tube(0.55, 0.55, 0.9, { paint: i % 2 ? '#ffffff' : '#e2304a', at: [0, 1.1 + i * 0.9, 0], glow: 0.14, snow: 0 }, 14);
      b.ball(1.25, { paint: GOLD, at: [0, 12.6, 0], glow: 0.55, snow: 0.3 }, 18);
      star(b, [0, 14.8, 0], 1);
      for (let turn = 0; turn < 3; turn++) b.ring(1.7 + turn * 0.25, 0.09, { paint: FAIRY[turn]!, at: [0, 12.6, 0], turn: [1.2 + turn * 0.35, turn * 0.7, 0], glow: 1.8, snow: 0, spin: [0.9, 0, 0] }, 32);
      b.halo([0, 12.6, 0], '#ffe27a', 14);
    },
  },
  teddy: {
    variants: 3,
    make: (b, r) => {
      const fur = r.pick([['#8a5636', '#b9814f'], ['#d9b98a', '#f4dfb8'], ['#6b4a3c', '#94705c']] as const);
      const part = (radius: number, at: [number, number, number], scale: [number, number, number] = [1, 1, 1], color: readonly [string, string] = fur): void => {
        b.ball(radius, { paint: [color[0], color[1]], at, scale, snow: 0.35 }, 13);
      };
      const pale: [string, string] = [fur[1], '#fff1de'];
      part(1.35, [0, 1.3, 0], [1, 1.05, 0.9]);
      part(0.9, [0, 1.25, 0.58], [1, 1.05, 0.75], pale);
      part(1, [0, 3.2, 0.1]);
      part(0.45, [0, 3, 0.95], [1, 0.8, 0.8], pale);
      b.ball(0.17, { paint: '#2a1a18', at: [0, 3.15, 1.32], snow: 0 }, 8);
      for (const side of [-1, 1]) {
        part(0.4, [side * 0.78, 4, 0], [1, 1, 0.6]);
        part(0.48, [side * 1.35, 1.9, 0.45], [0.85, 0.85, 1.5]);
        part(0.58, [side * 0.95, 0.45, 1.2], [0.95, 0.95, 1.3]);
        part(0.38, [side * 0.95, 0.5, 1.9], [1, 1, 0.4], pale);
        b.ball(0.11, { paint: '#1c1c28', at: [side * 0.36, 3.4, 0.98], glow: 0.001 }, 7);
        b.add(new THREE.ConeGeometry(0.42, 0.8, 8), { paint: '#e2304a', at: [side * 0.45, 2.3, 0.95], turn: [0, 0, side * 1.57], scale: [1, 1, 0.5], glow: 0.15, snow: 0 });
      }
      b.ball(0.2, { paint: '#ff6a7c', at: [0, 2.3, 1.05], glow: 0.2, snow: 0 }, 8);
    },
  },
  blocks: {
    variants: 3,
    make: (b, r) => {
      const colors = ['#e2304a', '#3f7fe8', '#2f9f62', '#ffb02e', '#a650dc'];
      const first = r.int(0, 4);
      [[-0.95, 0.85, 0], [0.95, 0.85, 0.2], [0, 2.5, 0.1]].forEach(([x, y, z], i) => {
        const turn: [number, number, number] = [0, r.range(-0.4, 0.4), 0];
        const at: [number, number, number] = [x!, y!, z!];
        b.box(1.6, 1.6, 1.6, { paint: ['#e8c088', '#fff1cf'], at, turn, snow: 0.6 });
        b.box(1.3, 1.3, 1.68, { paint: colors[(first + i) % 5]!, at, turn, snow: 0, glow: 0.12 });
        b.box(1.68, 1.3, 1.3, { paint: colors[(first + i + 2) % 5]!, at, turn, snow: 0, glow: 0.12 });
        const face: [number, number, number] = [x! + Math.sin(turn[1]) * 0.9, y!, z! + Math.cos(turn[1]) * 0.9];
        if (i === 0) star(b, face, 0.42, '#fff8ee', 0.6);
        else if (i === 1) b.ring(0.32, 0.1, { paint: '#fff8ee', at: face, turn, glow: 0.6 }, 14);
        else b.box(0.55, 0.55, 0.1, { paint: '#fff8ee', at: face, turn: [0, turn[1], Math.PI / 4], glow: 0.6 });
      });
    },
  },
  /** Christmas tree balls somebody has rolled out of the workshop. */
  bauble: {
    variants: 3,
    make: (b, r) => {
      const tones = [['#8f0f28', '#ff5a72'], ['#12603a', '#58e08c'], ['#1f3f9c', '#6fa8ff'], ['#8a5a10', '#ffd34d'], ['#5a2a8c', '#c08aff']] as const;
      const first = r.int(0, 4);
      [[0, 0, 1.7], [2.7, 0.9, 1.1], [-2.3, 1.1, 0.95]].forEach(([x, z, size], i) => {
        const tone = tones[(first + i * 2) % 5]!;
        const lean = r.range(-0.5, 0.5);
        const y = size! * 0.85;
        const up: [number, number, number] = [x! - Math.sin(lean) * size! * 1.05, y + Math.cos(lean) * size! * 1.05, z!];
        b.ball(size!, { paint: [tone[0], tone[1]], at: [x!, y, z!], glow: 0.16, snow: 0.15 }, 20);
        b.ring(size! * 1.005, size! * 0.07, { paint: '#fff1de', at: [x!, y, z!], turn: [Math.PI / 2 + 0.2, lean, 0], glow: 0.5, snow: 0 }, 28);
        b.tube(size! * 0.2, size! * 0.2, size! * 0.25, { paint: GOLD, at: up, turn: [0, 0, lean], snow: 0, glow: 0.3 }, 10);
        b.ring(size! * 0.17, size! * 0.04, { paint: GOLD, at: [up[0] - Math.sin(lean) * size! * 0.25, up[1] + Math.cos(lean) * size! * 0.25, up[2]], snow: 0, glow: 0.3 }, 10);
      });
    },
  },
  elves: {
    variants: 4,
    make: (b, r) => {
      const count = r.int(2, 4);
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * 1.35;
        const z = r.range(-0.4, 0.4);
        const coat = i % 2 ? '#c22a3c' : '#2f9f62';
        const hat = i % 2 ? '#2f9f62' : '#c22a3c';
        b.tube(0.2, 0.42, 0.95, { paint: coat, at: [x, 0.65, z], snow: 0 }, 9);
        b.tube(0.35, 0.35, 0.12, { paint: '#ffd34d', at: [x, 0.55, z], snow: 0, glow: 0.3 }, 9);
        b.ball(0.27, { paint: '#f0b790', at: [x, 1.32, z], snow: 0 }, 9);
        b.pipe([[x, 1.5, z], [x + 0.05, 1.95, z], [x + 0.35, 2.15, z]], 0.17, { paint: hat, snow: 0.2, sway: 0.1 }, 5);
        b.ring(0.25, 0.08, { paint: '#ffffff', at: [x, 1.5, z], turn: [Math.PI / 2, 0, 0], snow: 0 }, 10);
        b.ball(0.12, { paint: '#ffe08a', at: [x + 0.4, 2.12, z], glow: 1.6, sway: 0.1 }, 7);
        for (const side of [-1, 1]) {
          b.add(new THREE.ConeGeometry(0.08, 0.32, 5), { paint: '#f0b790', at: [x + side * 0.34, 1.36, z], turn: [0, 0, -side * 1.2], snow: 0 });
          b.ball(0.13, { paint: '#5b3440', at: [x + side * 0.16, 0.12, z + 0.14], scale: [0.8, 0.7, 1.5], snow: 0 }, 7);
          b.tube(0.07, 0.09, 0.6, { paint: coat, at: [x + side * 0.32, i % 2 ? 1.25 : 0.85, z + 0.12], turn: [0, 0, side * (i % 2 ? -0.7 : 0.4)], sway: i % 2 ? 0.14 : 0, snow: 0 }, 6);
        }
        if (!(i % 2)) present(b, [x, 0.75, z + 0.5], 0.42, r.pick(['#3f7fe8', '#a650dc', '#ff8a3c']), '#ffe27a');
      }
      b.halo([0, 1.6, 0.4], '#ffc46b', 3);
    },
  },
  penguins: {
    variants: 3,
    make: (b, r) => {
      const count = r.int(3, 5);
      for (let i = 0; i < count; i++) {
        const [x, z] = [(i - (count - 1) / 2) * 1.05, r.range(-0.6, 0.6)];
        const size = i === 1 ? 0.7 : r.range(0.9, 1.1);
        const at = (dx: number, dy: number, dz: number): [number, number, number] => [x + dx * size, dy * size, z + dz * size];
        b.ball(0.5 * size, { paint: '#1d2540', at: at(0, 0.7, 0), scale: [0.9, 1.35, 0.85], snow: 0.2, sway: 0.08 }, 11);
        b.ball(0.42 * size, { paint: '#ffffff', at: at(0, 0.65, 0.16), scale: [0.85, 1.3, 0.75], snow: 0, sway: 0.08 }, 10);
        b.ball(0.32 * size, { paint: '#1d2540', at: at(0, 1.45, 0), snow: 0.3, sway: 0.12 }, 10);
        b.add(new THREE.ConeGeometry(0.09 * size, 0.3 * size, 6), { paint: '#ffa02e', at: at(0, 1.42, 0.4), turn: [Math.PI / 2, 0, 0], snow: 0, sway: 0.12 });
        b.ring(0.3 * size, 0.1 * size, { paint: FAIRY[i % 4]!, at: at(0, 1.18, 0), turn: [Math.PI / 2, 0, 0], snow: 0, glow: 0.2, sway: 0.1 }, 10);
        for (const side of [-1, 1]) {
          b.ball(0.055 * size, { paint: '#ffffff', at: at(side * 0.13, 1.53, 0.28), glow: 0.5, sway: 0.12 }, 5);
          b.ball(0.2 * size, { paint: '#1d2540', at: at(side * 0.46, 0.75, 0), scale: [0.35, 1.5, 0.7], turn: [0, 0, side * 0.35], snow: 0, sway: 0.08 }, 7);
          b.ball(0.15 * size, { paint: '#ffa02e', at: at(side * 0.2, 0.06, 0.22), scale: [1, 0.4, 1.4], snow: 0 }, 7);
        }
      }
    },
  },
};
