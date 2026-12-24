import * as THREE from 'three';
import { ARCH } from '../../game/hazards';
import { Builder, type Model } from '../builder';
import { fir, snowman, star } from './props';

const SNOW: [string, string] = ['#c9d9ff', '#ffffff'];

const cloud = (b: Builder): void => {
  const puffs = [[0, 0, 0, 1.75], [-1.5, -0.25, 0, 1.2], [1.5, -0.2, 0, 1.25], [-0.75, 0.95, -0.1, 1.15], [0.8, 0.9, -0.1, 1.2], [-2.35, -0.55, 0, 0.7], [2.4, -0.5, 0, 0.75], [0, -0.55, 0.5, 1.3]] as const;
  for (const [x, y, z, r] of puffs) b.ball(r, { paint: ['#4c5580', '#a9b4dc'], at: [x, y, z], snow: 0.6 }, 14);
  // A grumpy face towards the player.
  for (const side of [-1, 1]) {
    b.ball(0.3, { paint: '#fff6d8', at: [side * 0.6, 0.35, 1.68], scale: [1, 1.15, 0.5], glow: 0.9 }, 10);
    b.ball(0.14, { paint: '#1a1c30', at: [side * 0.54, 0.28, 1.84], glow: 0.001 }, 8);
    b.box(0.72, 0.16, 0.16, { paint: '#1f2440', at: [side * 0.6, 0.78, 1.78], turn: [0, 0, side * 0.45], snow: 0 });
    b.ball(0.2, { paint: '#ff7a8a', at: [side * 1.12, -0.12, 1.55], scale: [1, 0.6, 0.4], glow: 0.35 }, 8);
  }
  b.ring(0.36, 0.08, { paint: '#1f2440', at: [0, -0.52, 1.78], snow: 0 }, 10, Math.PI);
};

const balloon = (b: Builder): void => {
  const colors = ['#e2304a', '#fff6ec'];
  for (let i = 0; i < 12; i++) {
    b.add(new THREE.SphereGeometry(2.7, 3, 14, (i / 12) * Math.PI * 2, Math.PI / 6, 0, Math.PI * 0.82), { paint: colors[i % 2]!, glow: 0.22, snow: 0.8 });
  }
  b.ring(1.45, 0.14, { paint: '#ffd34d', at: [0, -2.28, 0], turn: [Math.PI / 2, 0, 0], snow: 0 }, 18);
  b.lights(Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * 2.74, 0, Math.sin((i / 8) * Math.PI * 2) * 2.74] as const), 16, ['#ffd34d', '#ffffff'], 0.12);
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]] as const) {
    b.pipe([[x * 2, -2.3, z * 2], [x, -3.7, z]], 0.03, { paint: '#3a2a22', snow: 0 }, 1);
  }
  b.block(1.5, 1, 1.5, 0.15, { paint: ['#6d4630', '#a9764c'], at: [0, -4.2, 0] });
  b.tube(0.1, 0.25, 0.5, { paint: '#ff9a3c', at: [0, -3.1, 0], glow: 3 }, 6);
  b.halo([0, -2.9, 0], '#ff9a3c', 6);
  star(b, [0, 3, 0], 0.4);
};

/** Tall things in the way carry a red star, so the player can tell them from the scenery. */
const tower = (b: Builder): void => {
  b.box(3.3, 14, 3.3, { paint: ['#8d86a4', '#c9c2d4'], at: [0, 6.6, 0], snow: 0 });
  for (const y of [4, 8, 13.4]) b.box(3.7, 0.35, 3.7, { paint: '#efe9f2', at: [0, y, 0] });
  for (const end of [1, -1]) {
    b.tube(0.95, 0.95, 0.14, { paint: '#fff3cf', at: [0, 11.2, end * 1.7], turn: [Math.PI / 2, 0, 0], glow: 1.1 }, 18);
    b.box(0.1, 0.75, 0.06, { paint: '#26263a', at: [0, 11.5, end * 1.82], glow: 0.001 });
    b.box(0.55, 0.1, 0.06, { paint: '#26263a', at: [0.22, 11.2, end * 1.82], glow: 0.001 });
    for (const y of [2, 6]) b.box(0.8, 1.7, 0.1, { paint: '#ffc561', at: [0, y, end * 1.66], glow: 1.2 });
  }
  b.tube(0.05, 2.7, 6, { paint: '#5b3440', at: [0, 16.8, 0], turn: [0, Math.PI / 4, 0], snow: 1 }, 4);
  star(b, [0, 20.2, 0], 0.65, '#ff5a4a', 2.4);
  b.halo([0, 20.2, 0], '#ff4a3a', 7);
  b.lights([[1.9, 13.5, 1.9], [0, 19.4, 0.2]], 8, ['#ff4b4b', '#ffffff'], 0.13);
  b.lights([[-1.9, 13.5, 1.9], [0, 19.4, 0.2]], 8, ['#ff4b4b', '#ffffff'], 0.13);
};

const pine = (b: Builder): void => {
  // Tip at 17 metres; instances scale around it. The red lights say: obstacle.
  fir(b, 17, 6.6, 8, ['#0c2f33', '#2c6f63']);
  star(b, [0, 17.4, 0], 0.55, '#ff5a4a', 2.4);
  b.halo([0, 17.4, 0], '#ff4a3a', 6);
  for (let i = 0; i < 30; i++) {
    const t = i / 30;
    const angle = t * Math.PI * 9;
    const r = 3.4 * (1 - t) + 0.25;
    b.ball(0.13, { paint: i % 2 ? '#ff5a4a' : '#ffffff', at: [Math.cos(angle) * r, 2.6 + t * 13.6, Math.sin(angle) * r], glow: 2.4, blink: 1 + (i % 4) }, 5);
  }
};

const arch = (b: Builder): void => {
  const tone: [string, string] = ['#3f8fd8', '#dff4ff'];
  const { halfGap, post, lintel } = ARCH;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      b.add(new THREE.CylinderGeometry(post * (0.92 - i * 0.02), post * (1.12 - i * 0.03), lintel / 6 + 0.5, 6), {
        paint: tone, at: [side * halfGap, (i + 0.5) * (lintel / 6), 0], turn: [0, i * 0.5, 0], glow: 0.14, snow: 0.5,
      });
    }
    for (let i = 0; i < 4; i++) {
      b.tube(0.02, 0.55, 3 + i, { paint: tone, at: [side * (halfGap + 1.5 + i * 0.35), 1 + i * 0.4, 1 - i * 0.7], turn: [0, 0, -side * (0.3 + i * 0.12)], glow: 0.25 }, 5);
    }
  }
  const points = Array.from({ length: 9 }, (_, i) => {
    const angle = Math.PI - (i / 8) * Math.PI;
    return [Math.cos(angle) * halfGap, lintel + Math.sin(angle) * 5.5, 0] as const;
  });
  b.pipe(points, post * 0.95, { paint: tone, glow: 0.14, snow: 0.8 }, 20);
  b.lights(points.map(([x, y]) => [x * 0.86, y - 0.9, 0.7] as const), 21, ['#8fe8ff', '#ffffff', '#ff8ad8'], 0.16);
  for (let i = 1; i < 8; i++) {
    const [x, y] = points[i]!;
    const length = 1.2 + ((i * 5) % 4) * 0.5;
    b.tube(0.26, 0, length, { paint: SNOW, at: [x * 0.9, y - 1.6 - length / 2, 0], glow: 0.2 }, 6);
  }
  b.halo([-halfGap, 9, 0], '#6fc8ff', 9).halo([halfGap, 9, 0], '#6fc8ff', 9);
};

const MODELS = { cloud, balloon, tower, pine, arch, snowman: (b: Builder) => snowman(b, 1.15) };

export type HazardModel = keyof typeof MODELS;

export const buildHazard = (name: HazardModel): Model => {
  const b = new Builder();
  MODELS[name](b);
  return b.build();
};
