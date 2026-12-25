import * as THREE from 'three';
import type { Random } from '../../core/random';
import { Builder, type Model } from '../builder';

/** Decorations of Candy Canyon. */
export type SweetKind = 'lollipop' | 'gumdrop' | 'cottonTree' | 'donut' | 'iceCream' | 'cookie' | 'gingerMan';

const SPRINKLES = ['#ff4b6b', '#ffd34d', '#58d6a0', '#5aa8ff', '#ffffff', '#b67cff'];
const PASTELS = [['#ff9ccb', '#ffd9ec'], ['#9fd0ff', '#e0f1ff'], ['#c7a2ff', '#ecdcff'], ['#ffe08a', '#fff6cf']] as const;
const CREAMS = [['#ff8fb4', '#ffd0e0'], ['#8fe0c0', '#d8fff0'], ['#f6e3b8', '#fffaf0'], ['#7a4630', '#a86a48']] as const;

/** A giant jelly, soft and friendly: whoever lands on it flies up again. It stands on the ground, 9 metres high. */
export const buildJelly = (): Model => {
  const b = new Builder();
  b.add(new THREE.SphereGeometry(4.2, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), { paint: ['#0c9f86', '#8ff5d6'], scale: [1, 2.1, 1], glow: 0.34, snow: 0 });
  b.ring(4.25, 0.5, { paint: ['#ffd9ec', '#ffffff'], at: [0, 0.2, 0], turn: [Math.PI / 2, 0, 0], snow: 0.4 }, 28);
  // Grains of sugar.
  for (let i = 0; i < 46; i++) {
    const angle = i * 2.4;
    const up = 0.1 + (i / 46) * 0.82;
    const wide = 4.2 * Math.sqrt(1 - up * up) + 0.03;
    b.ball(0.13, { paint: '#ffffff', at: [Math.cos(angle) * wide, up * 8.8, Math.sin(angle) * wide], glow: 0.5, snow: 0 }, 5);
  }
  // It looks at whoever is coming.
  for (const side of [-1, 1]) {
    b.ball(0.5, { paint: '#2a1238', at: [side * 1.15, 5, 3.3], scale: [1, 1.3, 0.5], snow: 0 }, 10);
    b.ball(0.16, { paint: '#ffffff', at: [side * 1.15 + 0.16, 5.3, 3.58], glow: 0.8, snow: 0 }, 6);
    b.ball(0.4, { paint: '#ff5a9a', at: [side * 2, 4.1, 3.15], scale: [1, 0.6, 0.4], glow: 0.3, snow: 0 }, 8);
  }
  b.pipe([[-0.7, 4.1, 3.62], [0, 3.7, 3.75], [0.7, 4.1, 3.62]], 0.13, { paint: '#2a1238', snow: 0 }, 6);
  return b.build();
};

/** A round lollipop with a spiral on both sides. The middle of the disc is at `y`. */
export const swirl = (b: Builder, y: number, radius: number, sweet: string, stripe: string, glow = 0.18): void => {
  b.tube(radius, radius, radius * 0.34, { paint: sweet, at: [0, y, 0], turn: [Math.PI / 2, 0, 0], glow, snow: 0.35 }, 26);
  for (const side of [-1, 1]) {
    for (const start of [0, Math.PI]) {
      const points = Array.from({ length: 15 }, (_, i): [number, number, number] => {
        const t = i / 14;
        const angle = start + t * Math.PI * 2.6;
        return [Math.cos(angle) * radius * (0.08 + t * 0.86), y + Math.sin(angle) * radius * (0.08 + t * 0.86), side * radius * 0.17];
      });
      b.pipe(points, radius * 0.105, { paint: stripe, glow, snow: 0 }, 26);
    }
  }
};

/** A stick with a winding stripe. */
const stick = (b: Builder, height: number, radius: number, stripe: string): void => {
  const rings = Math.round(height / (radius * 2.6));
  for (let i = 0; i < rings; i++) {
    b.tube(radius, radius, height / rings, { paint: i % 2 ? stripe : '#ffffff', at: [0, ((i + 0.5) * height) / rings, 0], glow: 0.08, snow: 0 }, 9);
  }
};

const puff = (b: Builder, at: [number, number, number], radius: number, tone: readonly [string, string], sway = 0.08): void => {
  b.ball(radius, { paint: [tone[0], tone[1]], at, glow: 0.1, sway, snow: 0.35 }, 9);
};

export const SWEETS: Record<SweetKind, { variants: number; make: (b: Builder, random: Random) => void }> = {
  lollipop: {
    variants: 4,
    make: (b, r) => {
      const height = r.range(5, 9);
      stick(b, height, 0.17, '#ffffff');
      const [sweet, stripe] = r.pick([['#ff5a86', '#fff3f7'], ['#8f6bff', '#ffe08a'], ['#35c79a', '#fffbe0'], ['#ffb02e', '#ff4b6b']] as const);
      swirl(b, height + 1.3, r.range(1.7, 2.3), sweet, stripe);
      b.ring(0.34, 0.12, { paint: '#ff5a86', at: [0, height * 0.82, 0.1], snow: 0 }, 10);
    },
  },
  gumdrop: {
    variants: 3,
    make: (b, r) => {
      const colors = ['#ff4b6b', '#ffb02e', '#4fd08a', '#5aa8ff', '#b05cff'];
      const first = r.int(0, 4);
      [[0, 0, 1.7], [2, 0.7, 1.1], [-1.5, 1.3, 0.9]].forEach(([x, z, size], i) => {
        const color = new THREE.Color(colors[(first + i * 2) % 5]!);
        const pale = color.clone().lerp(new THREE.Color('#ffffff'), 0.45);
        b.add(new THREE.SphereGeometry(size!, 16, 9, 0, Math.PI * 2, 0, Math.PI / 2), { paint: [color, pale], at: [x!, -0.1, z!], scale: [1, 1.35, 1], glow: 0.22, snow: 0.5 });
      });
    },
  },
  /** Candy floss on a stick, tall as a tree. */
  cottonTree: {
    variants: 4,
    make: (b, r) => {
      const tone = r.pick(PASTELS);
      const height = r.range(3, 5);
      stick(b, height + 0.5, 0.26, '#ff7aa8');
      puff(b, [0, height + 1.4, 0], 2.1, tone);
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + r.range(-0.3, 0.3);
        puff(b, [Math.cos(angle) * 1.5, height + 0.9 + r.range(-0.2, 0.9), Math.sin(angle) * 1.5], r.range(1, 1.4), tone);
      }
      puff(b, [r.range(-0.3, 0.3), height + 3, 0], 1.45, tone, 0.14);
    },
  },
  donut: {
    variants: 3,
    make: (b, r) => {
      const icing = r.pick(['#ff7aa8', '#7a4630', '#9fe0ff']);
      // Leans in the sugar like a gate.
      const turn: [number, number, number] = [-0.12, 0, 0];
      b.add(new THREE.TorusGeometry(2.3, 1, 10, 26), { paint: ['#b8763c', '#e0a663'], at: [0, 2.1, 0], turn, snow: 0 });
      b.add(new THREE.TorusGeometry(2.3, 0.92, 10, 26), { paint: icing, at: [0, 2.13, 0.2], turn, glow: 0.08, snow: 0.4 });
      for (let i = 0; i < 34; i++) {
        const angle = r.range(0, Math.PI * 2);
        const radius = 2.3 + r.range(-0.55, 0.55);
        const front = 0.2 + Math.sqrt(Math.max(0, 0.92 ** 2 - (radius - 2.3) ** 2));
        b.box(0.32, 0.11, 0.11, { paint: SPRINKLES[i % 6]!, at: [Math.cos(angle) * radius, 2.13 + Math.sin(angle) * radius, front + 0.02], turn: [0, 0, r.range(0, 3)], glow: 0.35 });
      }
    },
  },
  /** Scoops as high as a hill, in a waffle that stands in the sugar. */
  iceCream: {
    variants: 3,
    make: (b, r) => {
      b.tube(3.1, 2, 4.2, { paint: ['#b8763c', '#eab876'], at: [0, 1.6, 0], snow: 0 }, 14);
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        b.pipe([[Math.cos(angle) * 2.05, -0.4, Math.sin(angle) * 2.05], [Math.cos(angle + 0.5) * 3.12, 3.7, Math.sin(angle + 0.5) * 3.12]], 0.09, { paint: '#8f5426', snow: 0 }, 2);
      }
      const first = r.int(0, 3);
      const scoop = (x: number, y: number, z: number, size: number, tone: number): void => {
        const [low, high] = CREAMS[(first + tone) % 4]!;
        b.ball(size, { paint: [low, high], at: [x, y, z], glow: 0.05, snow: 0.35 }, 16);
        b.ring(size * 0.86, size * 0.2, { paint: low, at: [x, y - size * 0.5, z], turn: [Math.PI / 2, 0, 0], snow: 0 }, 18);
      };
      scoop(-1.35, 4.9, 0.4, 2, 0);
      scoop(1.4, 4.9, 0.2, 2, 1);
      scoop(0, 7.5, 0, 2, 2);
      b.tube(0.34, 0.34, 4, { paint: ['#8f5426', '#d99a5a'], at: [1.5, 8.2, -0.5], turn: [0, 0, -0.42], snow: 0 }, 8);
      b.ball(0.62, { paint: '#e2203c', at: [-0.1, 9.8, 0.2], glow: 0.25, snow: 0.2 }, 12);
      for (let i = 0; i < 26; i++) {
        const angle = i * 2.4;
        const lift = 0.35 + (i / 26) * 0.6;
        const flat = Math.sqrt(1 - lift * lift);
        b.box(0.34, 0.12, 0.12, { paint: SPRINKLES[i % 6]!, at: [Math.cos(angle) * flat * 2.03, 7.5 + lift * 2.03, Math.sin(angle) * flat * 2.03], turn: [0, angle, 0.6], glow: 0.35 });
      }
    },
  },
  cookie: {
    variants: 2,
    make: (b, r) => {
      const lean = r.range(-0.3, -0.15);
      b.tube(2, 2, 0.6, { paint: ['#b8763c', '#dca262'], at: [0, 1.6, 0], turn: [Math.PI / 2 + lean, 0, 0], snow: 0.5 }, 20);
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.4;
        const far = 0.35 + (i / 9) * 1.35;
        const y = Math.sin(angle) * far;
        b.ball(0.24, { paint: '#4a2418', at: [Math.cos(angle) * far, 1.6 + y * Math.cos(lean), 0.32 + y * Math.sin(lean)], scale: [1, 1, 0.5], snow: 0 }, 7);
      }
    },
  },
  /** Gingerbread people out for a walk. */
  gingerMan: {
    variants: 3,
    make: (b, r) => {
      const count = r.int(1, 3);
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * 1.5;
        const size = i === 1 ? 0.72 : 1;
        const dough = { paint: ['#9a5526', '#c98243'] as [string, string], snow: 0.15, sway: 0.1 };
        const at = (dx: number, dy: number, dz = 0): [number, number, number] => [x + dx * size, dy * size, dz * size];
        b.ball(0.46 * size, { ...dough, at: at(0, 2), scale: [1, 1, 0.45] }, 12);
        b.ball(0.5 * size, { ...dough, at: at(0, 1.15), scale: [0.9, 1.15, 0.45] }, 12);
        for (const side of [-1, 1]) {
          b.ball(0.24 * size, { ...dough, at: at(side * 0.58, 1.55), scale: [1.6, 0.85, 0.7], turn: [0, 0, side * 0.7] }, 8);
          b.ball(0.26 * size, { ...dough, at: at(side * 0.26, 0.4), scale: [0.9, 1.6, 0.7], turn: [0, 0, side * 0.2] }, 8);
          b.ball(0.07 * size, { paint: '#ffffff', at: at(side * 0.16, 2.08, 0.21), glow: 0.4, sway: 0.1 }, 6);
          b.ball(0.09 * size, { paint: '#ffffff', at: at(side * 0.84, 1.8, 0.1), glow: 0.3, sway: 0.1 }, 6);
        }
        b.ring(0.17 * size, 0.035, { paint: '#ffffff', at: at(0, 1.95, 0.21), turn: [0, 0, Math.PI], glow: 0.4, sway: 0.1 }, 10, Math.PI);
        for (const y of [0.95, 1.25]) b.ball(0.08 * size, { paint: y > 1 ? '#ff4b6b' : '#58d6a0', at: at(0, y, 0.24), glow: 0.4, sway: 0.1 }, 6);
      }
    },
  },
};
