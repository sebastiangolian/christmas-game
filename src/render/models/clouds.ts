import * as THREE from 'three';
import { Random } from '../../core/random';
import { Builder, type Model } from '../builder';
import { fir, present, snowman, star, villager } from './props';

/** Decorations of Cloud Kingdom. */
export type CloudKind = 'cloudPuff' | 'isle' | 'castle' | 'rainbow' | 'airship';

const FAIRY = ['#ff4b4b', '#ffd34d', '#58e07c', '#5aa8ff', '#ff7ae0'];
const SNOW: [string, string] = ['#ffe3d6', '#ffffff'];

/** A piece of ground that floats: snow on top at height `y`, rock below. */
export const floatingGround = (b: Builder, radius: number, random: Random, y = 0, x = 0, z = 0): void => {
  const sides = b.simple ? 9 : 16;
  const rock = new THREE.CylinderGeometry(radius, radius * 0.16, radius * 1.15, sides, 4);
  const position = rock.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const low = 0.5 - position.getY(i) / (radius * 1.15);
    // Broken rock: rough at the sides, thin at the bottom.
    const rough = 1 + Math.sin(position.getX(i) * 2.1 + position.getY(i) * 1.7) * Math.cos(position.getZ(i) * 1.9) * 0.2 * Math.sin(low * Math.PI);
    position.setXYZ(i, position.getX(i) * rough * (1 - low * low * 0.25), position.getY(i), position.getZ(i) * rough * (1 - low * low * 0.25));
  }
  const cut = rock.toNonIndexed();
  cut.computeVertexNormals();
  b.add(cut, { paint: ['#5a4a78', '#a88a9c'], at: [x, y - radius * 0.575 - 0.25, z], snow: 0 });
  b.tube(radius * 0.97, radius * 1.05, 0.7, { paint: SNOW, at: [x, y - 0.4, z] }, sides * 2);
  const lumps = b.simple ? 6 : Math.max(12, Math.round(radius * 1.9));
  for (let i = 0; i < lumps; i++) {
    const angle = (i / lumps) * Math.PI * 2;
    b.ball(Math.min(radius, 13) * random.range(0.16, 0.24), { paint: SNOW, at: [x + Math.cos(angle) * radius * 0.95, y - 0.42, z + Math.sin(angle) * radius * 0.95], scale: [1.3, 0.55, 1.3] }, radius > 9 ? 14 : 8);
  }
  for (let i = 0; i < 3 && !b.simple; i++) {
    // Ice and light grow out of the rock.
    const angle = random.range(0, Math.PI * 2);
    const tall = random.range(0.8, 1.7);
    b.add(new THREE.CylinderGeometry(0.24, 0.01, tall, 5), { paint: ['#ffd9f0', '#8fd8ff'], at: [x + Math.cos(angle) * radius * 0.55, y - radius * 0.72, z + Math.sin(angle) * radius * 0.55], glow: 0.7 });
  }
};

/** What a house of the kingdom stands on. */
export const buildIsland = (radius: number, variant: number, simple = false): Model => {
  const b = new Builder(simple);
  floatingGround(b, radius, Random.for(61, variant));
  return b.build();
};

/** Tells from far away that an island drifts: a striped sail on each side, and a flag. */
export const buildSails = (simple = false): Model => {
  const b = new Builder(simple);
  for (const side of [-1, 1]) {
    const x = side * 4.8;
    b.tube(0.12, 0.18, 9.6, { paint: ['#6d4630', '#b98a5c'], at: [x, 4.7, 0.8], snow: 0.2 }, 7);
    // Three corners in stripes: wide at the bottom and nothing at the top.
    for (let i = 0; i < 5; i++) {
      const [low, high] = [i, i + 1].map((step) => ({ y: 1.9 + step * 1.36, wide: 3.5 * (1 - step / 5) + 0.05 }));
      const stripe = new THREE.Shape([[0, low!.y], [low!.wide, low!.y], [high!.wide, high!.y], [0, high!.y]].map(([dx, y]) => new THREE.Vector2(side * (dx! + 0.12), y)));
      b.add(new THREE.ExtrudeGeometry(stripe, { depth: 0.16, bevelEnabled: false }), { paint: i % 2 ? '#fff6e8' : '#1c86a8', at: [x, 0, 0.7], snow: 0, glow: 0.2, sway: 0.12 });
    }
    b.box(1.3, 0.55, 0.08, { paint: '#ff5a5f', at: [x + side * 0.7, 9.2, 0.8], snow: 0, glow: 0.3, sway: 0.4 });
  }
  return b.build();
};

const tower = (b: Builder, x: number, z: number, width: number, height: number, roof: string): void => {
  b.tube(width, width * 1.08, height, { paint: ['#e8c3cf', '#fff4ec'], at: [x, height / 2, z], snow: 0 }, 14);
  b.tube(width * 1.25, width, 0.7, { paint: '#ffe9d8', at: [x, height, z], snow: 0.4 }, 14);
  b.add(new THREE.ConeGeometry(width * 1.35, width * 3, 14), { paint: [roof, roof], at: [x, height + width * 1.5 + 0.3, z], snow: 0.35 });
  star(b, [x, height + width * 3.2 + 0.5, z], width * 0.42);
  for (let y = 2.6; y < height - 1; y += 3.4) {
    for (const turn of [-0.7, 0, 0.7]) {
      b.box(width * 0.42, 1.25, 0.2, { paint: ['#ffc561', '#ffe9b0'], at: [x + Math.sin(turn) * width * 1.02, y, z + Math.cos(turn) * width * 1.02], turn: [0, turn, 0], glow: 1.25 });
    }
  }
};

export const CLOUDS: Record<CloudKind, { variants: number; make: (b: Builder, random: Random) => void }> = {
  cloudPuff: {
    variants: 4,
    make: (b, r) => {
      const count = r.int(6, 9);
      for (let i = 0; i < count; i++) {
        const far = i ? r.range(1.5, 6) : 0;
        const angle = i * 2.4;
        const size = i ? r.range(1.6, 3) : 3.6;
        b.ball(size, { paint: ['#f0a9b4', '#fff6ee'], at: [Math.cos(angle) * far * 1.3, size * 0.15 - far * 0.12, Math.sin(angle) * far], scale: [1.2, 0.85, 1], snow: 0.5, sway: 0.16, glow: 0.06 }, 14);
      }
    },
  },
  /** A small island beside the way, each with somebody or something on it. */
  isle: {
    variants: 6,
    make: (b, r) => {
      const y = r.range(9, 21);
      const radius = r.range(3.2, 4.8);
      floatingGround(b, radius, r, y);
      // The parts below are made at the ground, so they go through a second builder that lifts them.
      const lift = (dx: number, dz: number, make: (into: Builder) => void): void => {
        const other = new Builder(b.simple);
        make(other);
        b.merge(other, [dx, y - 0.1, dz]);
      };
      lift(-radius * 0.35, -radius * 0.25, (into) => fir(into, r.range(5, 7.5), 3.6, 5, ['#1d5a4a', '#4aa47c'], 8));
      const guest = r.int(0, 2);
      if (guest === 0) lift(radius * 0.4, 0.6, (into) => snowman(into, 0.62));
      if (guest === 1) lift(radius * 0.4, 0.5, (into) => { villager(into, 1, [0, 0, 0], 0.2, 1, true); villager(into, 3, [-1, 0, 0.5], -0.2, 0.72, true); });
      if (guest === 2) lift(radius * 0.35, 0.5, (into) => { present(into, [0, 0, 0], 1.2, '#e2304a', '#ffe27a', 0.4); present(into, [-1.2, 0, 0.6], 0.8, '#3f7fe8', '#ffd34d', 1); });
      b.halo([0, y + 1.6, 0.8], '#ffc46b', 5);
    },
  },
  castle: {
    variants: 2,
    make: (b, r) => {
      const roofs = r.pick([['#e2607c', '#ff9a6b'], ['#6f7fe0', '#b07ae8']] as const);
      floatingGround(b, 13, r, 3);
      const other = new Builder(b.simple);
      other.box(13, 6.5, 8, { paint: ['#e8c3cf', '#fff4ec'], at: [0, 3.2, 0], snow: 0 });
      for (let i = 0; i < 7; i++) other.box(1.1, 1.2, 8.4, { paint: '#fff4ec', at: [-6 + i * 2, 6.9, 0], snow: 0.6 });
      other.tube(1.7, 1.7, 0.3, { paint: '#8a4a3c', at: [0, 2.4, 4.1], turn: [Math.PI / 2, 0, 0], snow: 0 }, 16);
      other.box(3.4, 2.6, 0.3, { paint: '#8a4a3c', at: [0, 1.2, 4.1], snow: 0 });
      for (const x of [-4.3, 4.3]) other.box(1.2, 1.9, 0.2, { paint: ['#ffc561', '#ffe9b0'], at: [x, 3.6, 4.05], glow: 1.3 });
      tower(other, -6.6, 2.6, 1.7, 11, roofs[0]);
      tower(other, 6.6, 2.6, 1.7, 12.5, roofs[0]);
      tower(other, -3.2, -2.4, 1.5, 16, roofs[1]);
      tower(other, 2.4, -2, 2.3, 20, roofs[0]);
      other.lights([[-6.6, 10.6, 4.6], [6.6, 12, 4.6]], 22, FAIRY, 0.2, 2.4);
      b.merge(other, [0, 2.8, 0]);
      b.halo([0, 7, 5], '#ffb86b', 15).halo([2.4, 27, -2], '#ffe27a', 9);
    },
  },
  rainbow: {
    variants: 1,
    make: (b) => {
      ['#ff5a6e', '#ff9a4a', '#ffe06b', '#6fe08c', '#6fb8ff', '#b48aff'].forEach((color, i) => {
        b.add(new THREE.TorusGeometry(24 - i * 0.95, 0.5, b.simple ? 4 : 7, b.simple ? 22 : 48, Math.PI), { paint: color, at: [0, -3, 0], glow: 0.55, snow: 0 });
      });
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) b.ball(2.6 + (i % 3) * 0.7, { paint: ['#f0a9b4', '#fff6ee'], at: [side * (21.6 + (i - 2.5) * 1.6), -2 + (i % 2) * 1.4, (i % 3) * 1.5 - 1.5], snow: 0.5, glow: 0.06 }, 12);
      }
    },
  },
  airship: {
    variants: 2,
    make: (b, r) => {
      const y = r.range(20, 27);
      const [hull, stripe] = r.pick([['#c9384a', '#fff1de'], ['#2f7f74', '#ffd98a']] as const);
      for (let i = 0; i < 12; i++) {
        b.add(new THREE.SphereGeometry(3.4, 3, 12, (i / 12) * Math.PI * 2, Math.PI / 6), { paint: i % 2 ? hull : stripe, at: [0, y, 0], turn: [Math.PI / 2, 0, 0], scale: [1, 2.3, 1], glow: 0.14, snow: 0.7, sway: 0.4 });
      }
      for (const [x, dy] of [[0, 3], [0, -3], [3, 0], [-3, 0]] as const) b.box(x ? 2.6 : 0.25, dy ? 2.6 : 0.25, 2.4, { paint: hull, at: [x, y + dy, 6.6], snow: 0.3, sway: 0.4 });
      b.block(1.7, 1.4, 5, 0.3, { paint: ['#6d4630', '#a9764c'], at: [0, y - 4.1, -0.4], sway: 0.4 });
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) b.box(0.1, 0.6, 0.7, { paint: ['#ffc561', '#ffe9b0'], at: [side * 0.88, y - 4, -2 + i * 1.1], glow: 1.4, sway: 0.4 });
      b.lights([[0, y - 0.8, -7.4], [1.6, y - 3, -2.5], [1.6, y - 3, 2.5], [0, y - 0.8, 7.4]], 22, FAIRY, 0.16);
      b.halo([0, y - 4, 0], '#ffb84a', 8);
    },
  },
};
