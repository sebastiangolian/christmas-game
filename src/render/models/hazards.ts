import * as THREE from 'three';
import { Random } from '../../core/random';
import { ARCH, GEYSER } from '../../game/hazards';
import { Builder, type Model } from '../builder';
import { fir, snowman, star } from './props';
import { swirl } from './sweets';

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
  // A garland of lights around the tree, thick enough to be seen from far away, and gold baubles between.
  const around = (t: number, angle: number, out: number): [number, number, number] => {
    const radius = (3.3 * (1 - t) ** 0.85 + 0.33) * out;
    return [Math.cos(angle) * radius, 2.3 + t * 14.2, Math.sin(angle) * radius];
  };
  for (let i = 0; i < 84; i++) {
    const t = (i / 84) ** 1.12;
    b.ball(0.15, { paint: i % 3 ? '#ff5148' : '#fff1d8', at: around(t, t * Math.PI * 13, 1.08), glow: 2.6, blink: 1 + (i % 4) * 1.4 }, 5);
  }
  for (let i = 0; i < 16; i++) b.ball(0.27, { paint: ['#b9801f', '#ffe08a'], at: around(i / 17, i * 2.4, 1.05), glow: 0.3, snow: 0 }, 8);
};

/** Flat faces, so ice looks cut and not blown up. */
const cut = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
  const flat = geometry.getIndex() ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
};

const arch = (b: Builder): void => {
  const tone: [string, string] = ['#2f7fd0', '#c9ecff'];
  const { halfGap, post, lintel } = ARCH;
  const random = Random.for(5, 31);
  const block = (x: number, y: number, z: number, r: number, stretch = 1.3): void => {
    b.add(cut(new THREE.IcosahedronGeometry(r, 0)), {
      paint: tone, at: [x, y, z], turn: [random.range(0, 3), random.range(0, 3), random.range(0, 3)], scale: [1, stretch, 1], glow: 0.16, snow: 0.7,
    });
  };
  for (const side of [-1, 1]) {
    for (let y = 0.5; y < lintel; y += 1.7) {
      const wide = post * (1.3 - (y / lintel) * 0.35);
      block(side * halfGap + random.range(-0.3, 0.3), y, random.range(-0.4, 0.4), wide);
    }
    for (let i = 0; i < 6; i++) {
      const tall = random.range(2.5, 6);
      b.add(cut(new THREE.CylinderGeometry(0.02, 0.6, tall, 5)), {
        paint: tone, at: [side * (halfGap + random.range(0.6, 2.6)), tall * 0.4, random.range(-1.6, 1.6)], turn: [0, 0, -side * random.range(0.05, 0.5)], glow: 0.3,
      });
    }
  }
  const points = Array.from({ length: 13 }, (_, i) => {
    const angle = Math.PI - (i / 12) * Math.PI;
    return [Math.cos(angle) * halfGap, lintel + Math.sin(angle) * 5, 0] as const;
  });
  points.forEach(([x, y]) => block(x, y, random.range(-0.3, 0.3), post * random.range(0.95, 1.2), 1));
  b.lights(points.map(([x, y]) => [x * 0.84, y - 1.5, 1.2] as const), 25, ['#8fe8ff', '#ffffff', '#ff8ad8'], 0.17);
  for (let i = 1; i < 12; i++) {
    const [x, y] = points[i]!;
    const length = random.range(1, 3.2);
    b.add(cut(new THREE.CylinderGeometry(0.32, 0.01, length, 5)), { paint: SNOW, at: [x * 0.92, y - 1.4 - length / 2, 0], glow: 0.22, snow: 0 });
  }
  b.halo([-halfGap, 9, 0], '#6fc8ff', 9).halo([halfGap, 9, 0], '#6fc8ff', 9);
};

/** The middle of the sweet is the origin; the stick goes down into the ground. */
const lollipop = (b: Builder): void => {
  for (let i = 0; i < 12; i++) b.tube(0.34, 0.34, 1.7, { paint: i % 2 ? '#e2304a' : '#ffffff', at: [0, -2.6 - i * 1.7, 0], glow: 0.12, snow: 0 }, 10);
  swirl(b, 0, 2.5, '#e2304a', '#fff3f7', 0.3);
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    b.ball(0.16, { paint: i % 2 ? '#ff5148' : '#fff1d8', at: [Math.cos(angle) * 2.58, Math.sin(angle) * 2.58, 0.2], glow: 2.6, blink: 1 + (i % 3) * 1.4 }, 5);
  }
  star(b, [0, 3.1, 0], 0.55, '#ff5a4a', 2.4);
  b.halo([0, 3.1, 0], '#ff4a3a', 6);
};

const CHOCOLATE: [string, string] = ['#4a2114', '#9a5532'];

/** The top of the chocolate is the origin. The renderer moves the whole column up and down. */
const geyser = (b: Builder): void => {
  const { height } = GEYSER;
  b.tube(0.95, 1.5, height + 2, { paint: CHOCOLATE, at: [0, -height / 2 - 1.4, 0], glow: 0.1, snow: 0 }, 14);
  const random = Random.for(8, 12);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    // Streams wind around the column.
    b.pipe(Array.from({ length: 6 }, (_, n): [number, number, number] => {
      const turn = angle + n * 0.7;
      const out = 0.95 + n * 0.09;
      return [Math.cos(turn) * out, -0.6 - n * (height / 5), Math.sin(turn) * out];
    }), 0.3, { paint: ['#5e2d1b', '#b46a40'], glow: 0.14, snow: 0 }, 14);
  }
  for (let i = 0; i < 16; i++) {
    // The crown splashes to all sides, some streams further than others.
    const angle = (i / 16) * Math.PI * 2 + random.range(-0.15, 0.15);
    const far = random.range(1.5, 2.7);
    const up = random.range(0.6, 1.9);
    const at = (t: number, y: number): [number, number, number] => [Math.cos(angle) * far * t, y, Math.sin(angle) * far * t];
    const paint: [string, string] = i % 3 ? ['#6b3520', '#c07a4c'] : ['#7d4429', '#d9935f'];
    b.pipe([at(0.1, -0.5), at(0.5, up), at(0.85, up * 0.55), at(1, -random.range(0.6, 2))], random.range(0.2, 0.36), { paint, glow: 0.16, snow: 0 }, 9);
    b.ball(random.range(0.14, 0.34), { paint: paint[1], at: at(random.range(0.6, 1.25), up + random.range(0.2, 1.3)), glow: 0.14, snow: 0 }, 7);
  }
  b.ball(1.15, { paint: ['#7a3f26', '#d9935f'], at: [0, 0, 0], glow: 0.18, snow: 0 }, 12);
  for (const [x, z] of [[0.5, 0.9], [-0.7, 0.7], [0.1, 1.15]] as const) b.block(0.6, 0.45, 0.6, 0.14, { paint: '#fff3f0', at: [x, 0.75, z], turn: [0.4, x, 0.3], glow: 0.35, snow: 0 });
};

/** The pool a geyser rises from. It is always there, so everybody sees where the next burst will be. */
const puddle = (b: Builder): void => {
  b.tube(2.9, 3.4, 0.7, { paint: ['#ffd7e6', '#ffffff'], at: [0, 0.2, 0], snow: 1 }, 22);
  b.tube(2.45, 2.45, 0.2, { paint: '#5a2a1a', at: [0, 0.52, 0], glow: 0.3, snow: 0 }, 22);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    b.ball(0.2, { paint: i % 2 ? '#ff5148' : '#fff1d8', at: [Math.cos(angle) * 2.75, 0.7, Math.sin(angle) * 2.75], glow: 2.6, blink: 1 + (i % 3) * 1.4 }, 6);
  }
};

const MODELS = { cloud, balloon, tower, pine, arch, lollipop, geyser, puddle, snowman: (b: Builder) => snowman(b, 1.15) };

export type HazardModel = keyof typeof MODELS;

export const buildHazard = (name: HazardModel): Model => {
  const b = new Builder();
  MODELS[name](b);
  return b.build();
};
