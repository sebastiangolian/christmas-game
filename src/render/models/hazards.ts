import * as THREE from 'three';
import { Random } from '../../core/random';
import { ARCH, GEYSER, CURTAIN } from '../../game/hazards';
import { Builder, type Model } from '../builder';
import { fir, snowman, star } from './props';
import { swirl } from './sweets';

const SNOW: [string, string] = ['#c9d9ff', '#ffffff'];

/** A tall buoy frozen into the ice, dark or with its lamp on. As high as a sleigh can dive. */
export const buildBuoy = (lit: boolean): Model => {
  const b = new Builder();
  b.tube(3.1, 3.5, 0.5, { paint: SNOW, at: [0, 0.15, 0] }, 20);
  b.tube(2.1, 2.5, 1.7, { paint: ['#8e1f2c', '#d8323c'], at: [0, 1.1, 0], snow: 0.5 }, 20);
  b.ring(2.25, 0.3, { paint: '#fff1de', at: [0, 1.5, 0], turn: [Math.PI / 2, 0, 0], snow: 0.4 }, 24);
  for (let i = 0; i < 4; i++) b.tube(0.95 - i * 0.05, 1.15 - i * 0.05, 1.15, { paint: i % 2 ? '#fff1de' : '#d8323c', at: [0, 2.5 + i * 1.15, 0], snow: 0 }, 16);
  b.tube(1.75, 1.35, 0.35, { paint: '#26304a', at: [0, 6.75, 0], snow: 0.3 }, 18);
  b.ball(1.5, lit ? { paint: '#ffe9a8', at: [0, 8.2, 0], glow: 3.4, snow: 0 } : { paint: ['#1c2942', '#6d8aa8'], at: [0, 8.2, 0], snow: 0 }, 18);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    b.tube(0.08, 0.08, 1.5, { paint: '#26304a', at: [Math.cos(angle) * 1.6, 7.6, Math.sin(angle) * 1.6], snow: 0 }, 6);
  }
  b.ring(1.6, 0.1, { paint: '#26304a', at: [0, 8.35, 0], turn: [Math.PI / 2, 0, 0], snow: 0 }, 20);
  b.tube(0.1, 0.75, 0.6, { paint: '#d8323c', at: [0, 9.8, 0], snow: 0 }, 14);
  if (lit) for (let i = 0; i < 12; i++) b.ball(0.2, { paint: '#ffd98a', at: [Math.cos(i * 0.524) * 1.75, 6.75, Math.sin(i * 0.524) * 1.75], glow: 3, blink: 1 + (i % 3), snow: 0 }, 6);
  return b.build();
};

/** A grumpy face towards the player. */
const face = (b: Builder, mx = 0, my = 0, mz = 0): void => {
  for (const side of [-1, 1]) {
    b.ball(0.3, { paint: '#fff6d8', at: [mx + side * 0.6, my + 0.35, mz + 1.68], scale: [1, 1.15, 0.5], glow: 0.9 }, 10);
    b.ball(0.14, { paint: '#1a1c30', at: [mx + side * 0.54, my + 0.28, mz + 1.84], glow: 0.001 }, 8);
    b.box(0.72, 0.16, 0.16, { paint: '#1f2440', at: [mx + side * 0.6, my + 0.78, mz + 1.78], turn: [0, 0, side * 0.45], snow: 0 });
    b.ball(0.2, { paint: '#ff7a8a', at: [mx + side * 1.12, my - 0.12, mz + 1.55], scale: [1, 0.6, 0.4], glow: 0.35 }, 8);
  }
  b.ring(0.36, 0.08, { paint: '#1f2440', at: [mx, my - 0.52, mz + 1.78], snow: 0 }, 10, Math.PI);
};

const cloud = (b: Builder, tone: [string, string] = ['#4c5580', '#a9b4dc'], snow = 0.6): void => {
  const puffs = [[0, 0, 0, 1.75], [-1.5, -0.25, 0, 1.2], [1.5, -0.2, 0, 1.25], [-0.75, 0.95, -0.1, 1.15], [0.8, 0.9, -0.1, 1.2], [-2.35, -0.55, 0, 0.7], [2.4, -0.5, 0, 0.75], [0, -0.55, 0.5, 1.3]] as const;
  for (const [x, y, z, r] of puffs) b.ball(r, { paint: tone, at: [x, y, z], snow }, 14);
  face(b);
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

/** The top of the chocolate is the origin. The renderer moves the whole column up and down and turns it. */
const geyser = (b: Builder): void => {
  const { height } = GEYSER;
  const random = Random.for(8, 12);
  // The jet: wide at the ground, thin in the middle and opening again at the top, with swellings on their way up.
  const jet = new THREE.CylinderGeometry(1, 1, height + 2, 18, 40, true);
  const position = jet.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const t = 0.5 - y / (height + 2);
    const angle = Math.atan2(z, x);
    const wide = 0.62 + 0.75 * (1 - t) ** 6 + 0.75 * t ** 2 + Math.sin(t * 26) * 0.1 + Math.sin(angle * 5 + t * 9) * 0.09;
    position.setXYZ(i, x * wide, y, z * wide);
  }
  jet.computeVertexNormals();
  b.add(jet, { paint: CHOCOLATE, at: [0, -height / 2 - 1, 0], glow: 0.1, snow: 0 });
  // Sheets that rise a little and fall far to all sides, in two rings.
  for (let i = 0; i < 22; i++) {
    const outer = i % 2 === 0;
    const angle = (i / 22) * Math.PI * 2 + random.range(-0.12, 0.12);
    const far = outer ? random.range(3, 4) : random.range(1.7, 2.4);
    const up = outer ? random.range(0.9, 1.6) : random.range(1.8, 2.8);
    const down = outer ? random.range(4.5, 7.5) : random.range(1.5, 3);
    const at = (t: number, y: number): [number, number, number] => [Math.cos(angle) * far * t, y, Math.sin(angle) * far * t];
    const paint: [string, string] = i % 3 ? ['#6b3520', '#c98654'] : ['#7d4429', '#e0a26c'];
    b.pipe([at(0.08, -0.8), at(0.35, up), at(0.68, up * 0.35), at(0.88, -down * 0.4), at(1, -down)], random.range(0.13, 0.24), { paint, glow: 0.16, snow: 0 }, 12);
    // Every stream breaks up into drops.
    for (let n = 0; n < 4; n++) {
      b.ball(random.range(0.1, 0.27) * (1 - n * 0.12), { paint: paint[1], at: at(1 + n * 0.05 + random.range(-0.04, 0.04), -down - 0.7 - n * random.range(0.8, 1.3)), scale: [1, 1.5, 1], glow: 0.16, snow: 0 }, 6);
    }
    if (!outer) b.ball(random.range(0.12, 0.24), { paint: paint[1], at: at(random.range(0.3, 0.8), up + random.range(0.4, 1.5)), glow: 0.16, snow: 0 }, 6);
  }
  b.ball(1.05, { paint: ['#7a3f26', '#e0a26c'], at: [0, 0.2, 0], scale: [1, 1.25, 1], glow: 0.18, snow: 0 }, 14);
  for (const [x, z] of [[0.5, 0.9], [-0.7, 0.7], [0.1, 1.15]] as const) b.block(0.6, 0.45, 0.6, 0.14, { paint: '#fff3f0', at: [x, 1.1, z], turn: [0.4, x, 0.3], glow: 0.35, snow: 0 });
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

const thunder = (b: Builder): void => {
  cloud(b, ['#1f2350', '#5b5f9c'], 0.15);
  b.lights([[-2.6, -1, 0.6], [0, -1.8, 1.3], [2.6, -1, 0.6]], 9, ['#ffe45c', '#fff8d0'], 0.15);
};

/** Lightning from the cloud down to where nobody sees its end. The cloud is the origin. */
const bolt = (b: Builder): void => {
  const random = Random.for(3, 9);
  const zigzag = (x: number, y: number, z: number, steps: number, size: number): void => {
    for (let i = 0; i < steps; i++) {
      const [nx, ny] = [x + (i % 2 ? 1 : -1) * random.range(0.6, 1.3) * (size / 0.3) ** 0.5, y - random.range(1.9, 2.9)];
      b.pipe([[x, y, z], [nx, ny, z]], size, { paint: '#ffe07a', glow: 1.2, snow: 0 }, 1);
      b.ball(size * 1.05, { paint: '#ffe07a', at: [nx, ny, z], glow: 1.2 }, 6);
      if (i % 3 === 1 && size > 0.2) zigzag(nx, ny, z, 2, 0.12);
      [x, y] = [nx, ny];
    }
  };
  zigzag(0.3, -1.4, 0.4, 13, 0.3);
  b.halo([0, -6, 0], '#ffe45c', 9);
};

/** Paper and stick of a rocket. The ground is the origin. */
const rocket = (b: Builder): void => {
  b.tube(0.55, 0.55, 2.2, { paint: ['#c01d38', '#ff5a6e'], at: [0, 2.7, 0], snow: 0, glow: 0.35 }, 12);
  for (const y of [2.1, 2.9]) b.tube(0.58, 0.58, 0.3, { paint: '#ffd45c', at: [0, y, 0], snow: 0, glow: 0.6 }, 12);
  b.add(new THREE.ConeGeometry(0.85, 1.4, 12), { paint: ['#ffd45c', '#fff3b0'], at: [0, 4.5, 0], snow: 0, glow: 0.6 });
  b.tube(0.08, 0.08, 3.6, { paint: '#c98a4a', at: [0.35, 1.5, 0], snow: 0 }, 5);
  b.halo([0, 3, 0], '#ff6a4a', 6);
};

/** The crate that rockets start from, with warning lights like every obstacle. */
const launcher = (b: Builder): void => {
  b.box(2.6, 1.1, 2.6, { paint: ['#5b3a24', '#a9764c'], at: [0, 0.55, 0], snow: 0.5 });
  for (const side of [-1, 1]) b.box(0.16, 1.2, 2.7, { paint: '#e2304a', at: [side * 0.9, 0.56, 0], snow: 0 });
  b.lights([[-1.4, 1.2, 1.4], [1.4, 1.2, 1.4]], 6, ['#ff4b4b', '#ffd34d'], 0.15);
};

/** Shows where a rocket will fly, one metre high; instances stretch it. */
const sight = (b: Builder): void => {
  b.tube(1, 1, 1, { paint: '#ffb45e', at: [0, 0.5, 0], glow: 0.8 }, 6);
};

/** Sparks that a rocket leaves behind, all the way up. Many small ones around a dim core: a bright column would dazzle. */
const trail = (b: Builder): void => {
  const random = Random.for(12, 31);
  b.tube(0.3, 0.5, 26, { paint: ['#ff7a3c', '#ffc86b'], at: [0, 13, 0], glow: 0.6, snow: 0 }, 8);
  for (let i = 0; i < 150; i++) {
    const angle = i * 2.4;
    const far = random.range(0.25, 1);
    b.add(new THREE.OctahedronGeometry(random.range(0.18, 0.4), 0), {
      paint: random.pick(['#ffd45c', '#ff9a3c', '#ff6a7a', '#fff0b8']), at: [Math.cos(angle) * far, (i / 150) * 26, Math.sin(angle) * far], turn: [angle, i, 0], glow: 1.05, snow: 0,
    });
  }
};

/** A dark goose, so it stands out over clouds and snow, with a red scarf. It flies to the right. The wings are apart, so they can beat. */
const goose = (b: Builder): void => {
  b.ball(0.62, { paint: ['#e9ecfa', '#27305f'], at: [0, 0, 0], scale: [1.5, 0.85, 0.85], snow: 0, glow: 0.05 }, 12);
  b.add(new THREE.ConeGeometry(0.42, 0.9, 7), { paint: '#27305f', at: [-1.05, 0.12, 0], turn: [0, 0, 1.75], scale: [1, 1, 0.6], snow: 0 });
  b.pipe([[0.7, 0.15, 0], [1.15, 0.5, 0], [1.65, 0.75, 0]], 0.2, { paint: '#1d2450', snow: 0, glow: 0.05 }, 5);
  b.ball(0.31, { paint: '#1d2450', at: [1.75, 0.85, 0], snow: 0, glow: 0.05 }, 9);
  b.ball(0.24, { paint: '#ffffff', at: [1.7, 0.7, 0], scale: [0.8, 0.8, 1.32], snow: 0 }, 7);
  // A lantern on the chest: something to look out for.
  b.ball(0.26, { paint: '#ffc04a', at: [0.72, -0.62, 0], glow: 3 }, 8);
  b.halo([0.72, -0.62, 0], '#ffb84a', 3);
  b.add(new THREE.ConeGeometry(0.13, 0.5, 6), { paint: '#ff8a2b', at: [2.2, 0.82, 0], turn: [0, 0, -Math.PI / 2], snow: 0, glow: 0.3 });
  for (const z of [-0.26, 0.26]) b.ball(0.06, { paint: '#ffffff', at: [1.88, 0.95, z], glow: 0.5 }, 5);
  b.ring(0.24, 0.11, { paint: '#e2304a', at: [1.1, 0.46, 0], turn: [0, Math.PI / 2, 0.9], snow: 0, glow: 0.35 }, 10);
  b.box(0.75, 0.2, 0.08, { paint: '#e2304a', at: [0.65, 0.62, 0.1], turn: [0, 0.2, 0.25], snow: 0, glow: 0.35, sway: 0.15 });
};

/** One wing; the joint is the origin and it reaches along +z. */
const wing = (b: Builder): void => {
  b.ball(0.5, { paint: ['#5b66a0', '#343e74'], at: [0, 0, 0.7], scale: [0.95, 0.16, 1.7], snow: 0, glow: 0.05 }, 10);
  for (let i = 0; i < 4; i++) b.ball(0.3, { paint: '#141a3c', at: [-0.3 - i * 0.05, 0, 0.8 + i * 0.27], scale: [1.25, 0.14, 0.5], snow: 0 }, 7);
};

/** Head and collar of the jack; the neck is the origin. */
const jack = (b: Builder): void => {
  b.ball(1.55, { paint: ['#f2c49a', '#ffe0c0'], at: [0, 2.2, 0], snow: 0, glow: 0.06 }, 18);
  b.ball(0.42, { paint: '#ff3b4b', at: [0, 2.2, 1.6], glow: 0.7 }, 12);
  b.ring(0.75, 0.13, { paint: '#c2203c', at: [0, 1.75, 1.28], turn: [0.35, 0, Math.PI], snow: 0, glow: 0.2 }, 14, Math.PI);
  for (const side of [-1, 1]) {
    b.ball(0.26, { paint: '#ffffff', at: [side * 0.55, 2.75, 1.34], scale: [1, 1.3, 0.5], glow: 0.5 }, 9);
    b.ball(0.13, { paint: '#1c1c28', at: [side * 0.52, 2.72, 1.5], glow: 0.001 }, 7);
    b.ball(0.28, { paint: '#ff7a8a', at: [side * 1.02, 1.95, 1.12], scale: [1, 0.7, 0.4], glow: 0.35 }, 8);
    // A cap with two bells.
    b.pipe([[side * 0.3, 3.3, 0], [side * 1.5, 4.5, 0], [side * 2.5, 3.6, 0.2]], 0.62, { paint: side > 0 ? '#e2304a' : '#3f7fe8', snow: 0.3, glow: 0.12 }, 9);
    b.ball(0.36, { paint: '#ffd34d', at: [side * 2.55, 3.05, 0.25], glow: 1.5 }, 9);
  }
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    b.add(new THREE.ConeGeometry(0.42, 1.2, 4), { paint: ['#e2304a', '#ffd34d', '#3f7fe8'][i % 3]!, at: [Math.cos(angle) * 1.15, 0.7, Math.sin(angle) * 1.15], turn: [Math.sin(angle) * 1.9, 0, -Math.cos(angle) * 1.9], snow: 0, glow: 0.12 });
  }
  star(b, [0, 5, 0], 0.5, '#ff5a4a', 2.4);
  b.halo([0, 5, 0], '#ff4a3a', 5);
};

/** Length of the spring at rest; the renderer stretches it. */
export const SPRING = 12;

const spring = (b: Builder): void => {
  const turns = 8;
  b.pipe(Array.from({ length: turns * 8 + 1 }, (_, i): [number, number, number] => {
    const angle = (i / 8) * Math.PI * 2;
    return [Math.cos(angle) * 0.8, (i / (turns * 8)) * SPRING, Math.sin(angle) * 0.8];
  }), 0.15, { paint: ['#8fa4e0', '#e8eeff'], snow: 0, glow: 0.12 }, turns * 14);
};

const box = (b: Builder): void => {
  b.box(3.4, 2.7, 3.4, { paint: ['#24489c', '#3f7fe8'], at: [0, 1.35, 0], snow: 0 });
  for (const y of [0.2, 2.6]) b.box(3.6, 0.3, 3.6, { paint: '#ffd34d', at: [0, y, 0], snow: 0, glow: 0.25 });
  b.box(3.4, 0.2, 3.4, { paint: '#e2304a', at: [0, 3.9, -2.2], turn: [1.25, 0, 0], snow: 0.6 });
  star(b, [0, 1.4, 1.75], 0.85, '#ffe27a', 1);
  for (const side of [-1, 1]) star(b, [side * 1.2, 0.8, 1.74], 0.3, '#ffffff', 0.8);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * 4;
    const [edge, along] = [Math.floor(t), (t % 1) * 3.4 - 1.7];
    const [x, z] = ([[along, 1.8], [1.8, -along], [-along, -1.8], [-1.8, along]] as const)[edge]!;
    b.ball(0.17, { paint: i % 2 ? '#ff5148' : '#fff1d8', at: [x, 2.85, z], glow: 2.6, blink: 1 + (i % 3) * 1.4 }, 6);
  }
};

/** A toy biplane. It flies towards -z. */
const plane = (b: Builder): void => {
  b.add(new THREE.CylinderGeometry(0.62, 0.3, 3.4, 12), { paint: ['#b01e30', '#ff4b5f'], at: [0, 0, 0.3], turn: [-Math.PI / 2, 0, 0], snow: 0, glow: 0.12 });
  b.ball(0.63, { paint: '#ffd34d', at: [0, 0, -1.45], scale: [1, 1, 0.6], snow: 0, glow: 0.3 }, 12);
  for (const y of [-0.35, 0.95]) b.block(5, 0.16, 1.15, 0.07, { paint: ['#ffd34d', '#fff1a8'], at: [0, y, -0.35], snow: 0.5, glow: 0.14 });
  for (const x of [-1.9, -0.8, 0.8, 1.9]) b.box(0.1, 1.3, 0.1, { paint: '#5b3440', at: [x, 0.3, -0.35], snow: 0 });
  b.box(1.9, 0.12, 0.7, { paint: '#ffd34d', at: [0, 0.1, 1.85], snow: 0.4, glow: 0.14 });
  b.box(0.12, 0.95, 0.7, { paint: '#3f7fe8', at: [0, 0.55, 1.85], snow: 0, glow: 0.14 });
  // The pilot is an elf.
  b.ball(0.3, { paint: '#f0b790', at: [0, 0.68, 0.45], snow: 0 }, 9);
  b.add(new THREE.ConeGeometry(0.28, 0.62, 9), { paint: '#2f9f62', at: [0, 1.1, 0.5], turn: [0.3, 0, 0], snow: 0 });
  for (const angle of [0, Math.PI / 2]) b.box(2.1, 0.17, 0.06, { paint: '#fff1de', at: [0, 0, -1.95], turn: [0, 0, angle], snow: 0, glow: 0.2, spin: [0, 19, 0] });
  for (const side of [-1, 1]) {
    b.ball(0.2, { paint: side > 0 ? '#58e07c' : '#ff4b4b', at: [side * 2.5, 0.95, -0.35], glow: 3 }, 7);
    b.ball(0.26, { paint: '#2a2f45', at: [side * 0.55, -0.95, -0.7], scale: [0.5, 1, 1], snow: 0 }, 8);
  }
};

/** An arrow of light towards the open half. */
const arrow = (b: Builder, x: number, y: number, z: number, down: boolean): void => {
  for (const side of [-1, 1]) b.box(1.9, 0.5, 0.3, { paint: '#fff3c4', at: [x + side * 0.62, y, z], turn: [0, 0, side * (down ? 0.75 : -0.75)], glow: 1.7 });
};

/** Rows of paper lanterns between two poles. Large arrows of light point to the open half. */
const lanterns = (b: Builder, high: boolean): void => {
  const wide = 16.8;
  const { high: from, low: to, top } = CURTAIN;
  const edge = high ? from + 0.5 : to - 0.5;
  const step = high ? 2.3 : -2.3;
  for (const side of [-1, 1]) {
    b.tube(0.16, 0.24, top, { paint: ['#4a2b20', '#7a4a32'], at: [side * wide, top / 2, 0] }, 8);
    b.ball(0.42, { paint: '#ffd76b', at: [side * wide, top + 0.2, 0], glow: 1.4 }, 8);
  }
  for (let row = 0; row < 4; row++) {
    const y = edge + row * step;
    b.pipe([[-wide, y + 0.75, 0], [0, y + 0.55, 0], [wide, y + 0.75, 0]], 0.05, { paint: '#3a2230' }, 8);
    const count = row ? 11 : 15;
    for (let i = 0; i < count; i++) {
      const x = (((i + (row % 2 ? 0.5 : 0)) / (count - (row % 2 ? 0 : 1))) * 2 - 1) * (wide - 1.4);
      // The arrows need room in the second row.
      if (row === 1 && [-8, 0, 8].some((at) => Math.abs(x - at) < 1.7)) continue;
      const paint = row ? (['#e2304a', '#ff8a3c', '#f2b632'] as const)[(i + row) % 3]! : '#ffd34d';
      b.ball(row ? 0.5 : 0.58, { paint, at: [x, y, 0], scale: [1, 0.86, 1], glow: row ? 0.7 : 1.1 }, 8);
      b.tube(0.2, 0.2, 0.16, { paint: '#3a2230', at: [x, y + 0.5, 0] }, 6);
    }
  }
  for (const x of [-8, 0, 8]) arrow(b, x, edge + step * (high ? 0.95 : 0.8), 0, high);
};

/** A bank of dark cloud from one edge of the way to the other, with the same arrows of light. */
const bank = (b: Builder, high: boolean): void => {
  const { high: from, low: to } = CURTAIN;
  const [edge, out] = high ? [from + 0.2, 1] : [to - 0.2, -1];
  const random = Random.for(high ? 5 : 6, 3);
  // From the edge inwards: puffs of every size, a little higher in the middle, the far ones darker. The last row of a low one is lost in the clouds of the land.
  for (const [row, tone] of ([['#4a4388', '#c3b7ee'], ['#3f3a7c', '#a99fdc'], ['#383470', '#8f86c8'], ['#383470', '#8f86c8']] as [string, string][]).entries()) {
    if (high && row === 3) break;
    const wide = high ? 17.4 - row * 2.6 : 17.4;
    for (let x = -wide; x < wide; ) {
      const r = random.range(1.25, 2.1) + row * 0.55;
      const y = row ? row * 3.1 + random.range(-0.7, 0.7) : r + random.range(0, 0.5);
      b.ball(r, { paint: tone, at: [x + r * 0.7, edge + out * y, random.range(-0.9, 0.3) - row * 0.3], scale: [1.15, 0.95, 0.85], snow: high ? 0.25 : 0.6 }, 11);
      x += r * random.range(1.15, 1.5);
    }
  }
  for (const x of [-4.4, 4.4]) face(b, x, edge + out * 3.2, 0.7);
  for (const x of [-9, 0, 9]) arrow(b, x, edge + out * 2.2, 1.9, high);
};

const MODELS = { bankHigh: (b: Builder) => bank(b, true), bankLow: (b: Builder) => bank(b, false), lanternsHigh: (b: Builder) => lanterns(b, true), lanternsLow: (b: Builder) => lanterns(b, false), rocket, launcher, sight, trail, jack, spring, box, plane, thunder, bolt, goose, wing, cloud: (b: Builder) => cloud(b), balloon, tower, pine, arch, lollipop, geyser, puddle, snowman: (b: Builder) => snowman(b, 1.15) };

export type HazardModel = keyof typeof MODELS;

export const buildHazard = (name: HazardModel): Model => {
  const b = new Builder();
  MODELS[name](b);
  return b.build();
};
