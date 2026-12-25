import * as THREE from 'three';
import { Random } from '../../core/random';
import { Builder, type Model } from '../builder';
import type { LandLook, PropKind } from '../lands';
import { CLOUDS } from './clouds';
import { SWEETS } from './sweets';
import { TOYS } from './toys';

const FAIRY = ['#ff4b4b', '#ffd34d', '#58e07c', '#5aa8ff', '#ff7ae0'];
const SNOW: [string, string] = ['#c9d9ff', '#ffffff'];
const WOOD: [string, string] = ['#4a2f24', '#6d4630'];

/** A fir with snowy skirts. `height` is the tip above the ground. */
export const fir = (b: Builder, height: number, width: number, layers: number, green: [string, string], lit = 0): void => {
  b.tube(width * 0.09, width * 0.13, height * 0.2, { paint: WOOD, at: [0, height * 0.08, 0], snow: 0 }, 7);
  const start = height * 0.12;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const radius = width * (1 - t) ** 0.85 * 0.5 + width * 0.05;
    const tall = ((height - start) / layers) * 1.75;
    const y = start + (height - start) * t + tall / 2;
    const cone = new THREE.ConeGeometry(radius, tall, 11, 2, true);
    // Uneven hem: branches, not a paper cone.
    const position = cone.getAttribute('position');
    for (let v = 0; v < position.count; v++) {
      if (position.getY(v) > -tall / 2 + 0.01) continue;
      const wave = 1 + (v % 2 ? 0.13 : -0.1);
      position.setXYZ(v, position.getX(v) * wave, position.getY(v) - (v % 2 ? tall * 0.07 : 0), position.getZ(v) * wave);
    }
    cone.computeVertexNormals();
    b.add(cone, { paint: green, at: [0, Math.min(y, height - tall / 2), 0], turn: [0, i * 0.7, 0], sway: 0.12 * t + 0.02, snow: 0 });
    // Snow lying on the upper half of every layer.
    b.add(new THREE.ConeGeometry(radius * 0.66, tall * 0.62, 9, 1, true), {
      paint: SNOW, at: [0, Math.min(y, height - tall / 2) + tall * 0.2, 0], turn: [0, i * 0.7, 0], sway: 0.12 * t + 0.02,
    });
    if (lit) {
      const count = Math.max(5, Math.round(lit * (1 - t)));
      for (let n = 0; n < count; n++) {
        const angle = (n / count) * Math.PI * 2 + i;
        b.ball(0.13, {
          paint: FAIRY[(n + i) % 5]!, glow: 2.6, blink: 1 + ((n * 3 + i) % 5) * 1.3,
          at: [Math.cos(angle) * radius * 1.02, y - tall * 0.47, Math.sin(angle) * radius * 1.02],
        }, 5);
      }
    }
  }
};

export const star = (b: Builder, at: [number, number, number], size: number, color = '#ffe27a', glow = 1.8): void => {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.44 : size;
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i) shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: size * 0.16, bevelEnabled: true, bevelSize: size * 0.1, bevelThickness: size * 0.14, bevelSegments: 1 });
  geometry.translate(0, 0, -size * 0.08);
  b.add(geometry, { paint: color, at, glow });
};

export const present = (b: Builder, at: [number, number, number], size: number, paper: string, ribbon: string, turn = 0): void => {
  const [x, y, z] = at;
  const mid = y + size / 2;
  b.box(size, size, size, { paint: paper, at: [x, mid, z], turn: [0, turn, 0], snow: 0.25 });
  b.box(size * 1.03, size * 1.03, size * 0.2, { paint: ribbon, at: [x, mid, z], turn: [0, turn, 0], snow: 0 });
  b.box(size * 0.2, size * 1.03, size * 1.03, { paint: ribbon, at: [x, mid, z], turn: [0, turn, 0], snow: 0 });
  for (const side of [-1, 1]) {
    b.ring(size * 0.17, size * 0.055, { paint: ribbon, at: [x + side * size * 0.15, y + size * 1.12, z], turn: [0, turn, side * 0.5], snow: 0 }, 8);
  }
};

export const snowman = (b: Builder, scale = 1): void => {
  const s = scale;
  b.ball(1 * s, { paint: SNOW, at: [0, 0.8 * s, 0] }, 14);
  b.ball(0.74 * s, { paint: SNOW, at: [0, 2.05 * s, 0] }, 14);
  b.ball(0.52 * s, { paint: SNOW, at: [0, 3 * s, 0] }, 14);
  b.add(new THREE.ConeGeometry(0.1 * s, 0.6 * s, 7), { paint: '#ff8a2b', at: [0, 3 * s, 0.75 * s], turn: [Math.PI / 2, 0, 0], snow: 0 });
  for (const side of [-1, 1]) {
    b.ball(0.07 * s, { paint: '#1c1c28', at: [side * 0.18 * s, 3.14 * s, 0.47 * s], snow: 0 }, 6);
    b.pipe([[side * 0.6 * s, 2.2 * s, 0], [side * 1.2 * s, 2.6 * s, 0.1], [side * 1.6 * s, 3 * s, 0.1]], 0.06 * s, { paint: '#4a2f24', snow: 0 }, 4);
  }
  for (const y of [1.75, 2.05, 2.35]) b.ball(0.07 * s, { paint: '#1c1c28', at: [0, y * s, 0.73 * s], snow: 0 }, 6);
  b.ring(0.46 * s, 0.13 * s, { paint: '#d8323c', at: [0, 2.6 * s, 0], turn: [Math.PI / 2, 0, 0], snow: 0.3 }, 14);
  b.box(0.24 * s, 0.8 * s, 0.1 * s, { paint: '#d8323c', at: [0.26 * s, 2.2 * s, 0.66 * s], turn: [0.1, 0, 0.12], snow: 0 });
  b.tube(0.55 * s, 0.55 * s, 0.08 * s, { paint: '#26263a', at: [0, 3.42 * s, 0] }, 14);
  b.tube(0.36 * s, 0.38 * s, 0.6 * s, { paint: '#26263a', at: [0, 3.72 * s, 0] }, 14);
  b.tube(0.385 * s, 0.385 * s, 0.12 * s, { paint: '#d8323c', at: [0, 3.54 * s, 0], snow: 0 }, 14);
};

const candyCane = (b: Builder): void => {
  const points: [number, number, number][] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    if (t < 0.6) points.push([0, t * 5.2, 0]);
    else {
      const angle = ((t - 0.6) / 0.4) * Math.PI;
      points.push([0.8 - Math.cos(angle) * 0.8, 3.12 + Math.sin(angle) * 0.9, 0]);
    }
  }
  for (let i = 0; i < 18; i++) {
    b.pipe([points[i]!, points[i + 1]!], 0.22, { paint: i % 2 ? '#ffffff' : '#e2304a', glow: 0.12, snow: 0.4 }, 1);
  }
};

const COATS = [['#c23b3b', '#2f6b4f'], ['#2f6b9f', '#d8a23c'], ['#2f7a55', '#c23b3b'], ['#8a4fb0', '#fff1de'], ['#d0803a', '#3a5fa0']] as const;

/** Somebody in a winter coat with a candle, looking along +z. `wave` lifts an arm. */
export const villager = (
  b: Builder, look: number, [x, y, z]: readonly [number, number, number] = [0, 0, 0], turn = 0, size = 1, wave = false, spin?: readonly [number, number, number],
): void => {
  const [coat, hat] = COATS[look % COATS.length]!;
  const at = (dx: number, dy: number, dz: number): [number, number, number] => [
    x + (dx * Math.cos(turn) + dz * Math.sin(turn)) * size, y + dy * size, z + (dz * Math.cos(turn) - dx * Math.sin(turn)) * size,
  ];
  const part = { scale: size, ...(spin ? { spin } : {}) };
  b.tube(0.24, 0.5, 1.2, { paint: coat, at: at(0, 0.7, 0), snow: 0.3, ...part }, 9);
  b.ball(0.27, { paint: '#f0b790', at: at(0, 1.5, 0), snow: 0, ...part }, 9);
  b.ring(0.24, 0.09, { paint: hat, at: at(0, 1.3, 0), turn: [Math.PI / 2, 0, 0], snow: 0, ...part }, 9);
  b.add(new THREE.ConeGeometry(0.28, 0.45, 9), { paint: hat, at: at(0, 1.82, 0), snow: 0.3, ...part });
  b.ball(0.1, { paint: '#ffffff', at: at(0, 2.06, 0), ...part }, 6);
  b.tube(0.05, 0.05, 0.3, { paint: '#fff6e0', at: at(0.34, 1.05, 0.28), snow: 0, ...part }, 5);
  b.ball(0.09, { paint: '#ffc04a', at: at(0.34, 1.28, 0.28), glow: 4, ...part }, 6);
  if (wave) {
    b.tube(0.08, 0.1, 0.75, { paint: coat, at: at(-0.42, 1.55, 0), turn: [0, 0, 0.45], sway: 0.16, snow: 0, ...part }, 6);
    b.ball(0.11, { paint: hat, at: at(-0.6, 1.98, 0), sway: 0.24, snow: 0, ...part }, 7);
  }
};

type Make = (b: Builder, random: Random, land: LandLook) => void;

const MAKERS: Record<PropKind, { variants: number; make: Make }> = {
  ...SWEETS,
  ...CLOUDS,
  ...TOYS,
  pine: { variants: 3, make: (b, r) => fir(b, r.range(5.5, 8), r.range(3.6, 4.6), 5, ['#123c33', '#2f7658']) },
  pineTall: { variants: 3, make: (b, r) => fir(b, r.range(10, 13.5), r.range(4.6, 5.6), 7, ['#0e332f', '#28694f']) },
  pineLit: {
    variants: 2,
    make: (b, r) => {
      const height = r.range(7.5, 9);
      fir(b, height, 5, 6, ['#12402f', '#2f7a55'], 12);
      star(b, [0, height + 0.5, 0], 0.7);
      b.halo([0, height * 0.45, 0], '#ffb84a', 9);
      b.halo([0, height + 0.5, 0], '#ffe27a', 4);
    },
  },
  birch: {
    variants: 2,
    make: (b, r) => {
      b.pipe([[0, -0.3, 0], [0.1, 2.4, 0], [-0.1, 5.4, 0.1]], 0.16, { paint: ['#8d93a8', '#d8dce8'], snow: 0.3 }, 5);
      for (let i = 0; i < 11; i++) {
        const angle = r.range(0, 6.28);
        const y = 2 + i * 0.32;
        const reach = 2.1 - i * 0.12;
        b.pipe([[0, y, 0], [Math.cos(angle) * reach * 0.5, y + 0.7, Math.sin(angle) * reach * 0.5], [Math.cos(angle) * reach, y + 1.5, Math.sin(angle) * reach]], 0.05, { paint: '#dfe6f5', sway: 0.1 }, 3);
      }
    },
  },
  lamp: {
    variants: 1,
    make: (b, _r, land) => {
      b.tube(0.09, 0.14, 4.2, { paint: '#1d2436', at: [0, 2.1, 0], snow: 0 }, 8);
      b.tube(0.3, 0.4, 0.4, { paint: '#1d2436', at: [0, 0.2, 0] }, 8);
      b.tube(0.36, 0.24, 0.75, { paint: land.lamps, at: [0, 4.6, 0], glow: 2.2 }, 6);
      b.tube(0.05, 0.5, 0.32, { paint: '#1d2436', at: [0, 5.12, 0] }, 6);
      b.ball(0.32, { paint: SNOW, at: [0, 5.2, 0], scale: [1.4, 0.6, 1.4] }, 8);
      b.ring(0.3, 0.1, { paint: ['#1f6a3c', '#3fa05c'], at: [0, 3.6, 0.14], snow: 0.3 }, 10);
      b.box(0.3, 0.16, 0.12, { paint: '#e2304a', at: [0, 3.3, 0.24], snow: 0 });
      b.halo([0, 4.6, 0], land.lamps, 6);
    },
  },
  snowmanCute: { variants: 1, make: (b) => snowman(b, 0.8) },
  fence: {
    variants: 1,
    make: (b) => {
      for (let i = 0; i < 7; i++) {
        b.box(0.18, 1.1, 0.1, { paint: WOOD, at: [0, 0.5, -3 + i], snow: 0 });
        b.ball(0.17, { paint: SNOW, at: [0, 1.1, -3 + i], scale: [1, 0.7, 1] }, 6);
      }
      for (const y of [0.4, 0.8]) b.box(0.08, 0.12, 6.4, { paint: WOOD, at: [0, y, 0] });
      b.lights([[0.1, 1, -3], [0.1, 1, 3]], 13, FAIRY, 0.08, 0.2);
    },
  },
  gifts: {
    variants: 2,
    make: (b, r) => {
      const papers = [['#e2304a', '#ffe27a'], ['#2f8f5b', '#ffffff'], ['#3f6fd8', '#ffd34d'], ['#9a4fd0', '#a8ffe0']] as const;
      papers.forEach(([paper, ribbon], i) => present(b, [((i % 2) - 0.5) * 1.6, 0, (i < 2 ? -0.7 : 0.8)], r.range(0.8, 1.3), paper, ribbon, r.range(0, 1.5)));
      present(b, [0, 1.05, 0], 0.8, '#ffd34d', '#e2304a', 0.4);
    },
  },
  candyCane: { variants: 1, make: candyCane },
  rock: {
    variants: 2,
    make: (b, r) => {
      for (let i = 0; i < 3; i++) {
        b.add(new THREE.DodecahedronGeometry(r.range(0.8, 1.7), 0), { paint: ['#3c4668', '#66749c'], at: [r.range(-1.4, 1.4), 0.3, r.range(-1.2, 1.2)], turn: [r.range(0, 3), r.range(0, 3), 0], scale: [1, 0.8, 1] });
      }
    },
  },
  crystal: {
    variants: 3,
    make: (b, r) => {
      const tones = [['#4fb8ff', '#e4f7ff'], ['#b06bff', '#f6e2ff'], ['#ff7ad0', '#ffe8f7']] as const;
      const tone = r.pick(tones);
      for (let i = 0; i < 6; i++) {
        const tall = r.range(1.6, 4.6);
        const lean = r.range(-0.5, 0.5);
        const x = r.range(-1.2, 1.2);
        b.add(new THREE.CylinderGeometry(0.02, 0.42, tall * 0.35, 6), { paint: tone[1], at: [x - Math.sin(lean) * tall * 0.67, Math.cos(lean) * tall * 0.67, i * 0.3 - 0.9], turn: [0, 0, lean], glow: 0.5 });
        b.add(new THREE.CylinderGeometry(0.42, 0.3, tall, 6), { paint: [tone[0], tone[1]], at: [x, 0, i * 0.3 - 0.9], turn: [0, 0, lean], glow: 0.4 });
      }
      b.halo([0, 1.4, 0], tone[0], 6);
    },
  },
  /** Crystals as high as a church, grown out of the slope. */
  spire: {
    variants: 4,
    make: (b, r) => {
      const [deep, clear, tip] = r.pick([['#2f63ff', '#8fd4ff', '#e4f7ff'], ['#6a2fff', '#b98dff', '#f0dcff'], ['#ff3fae', '#ff9ad6', '#ffe3f4'], ['#1fb4c8', '#8df0ea', '#e2fffb']] as const);
      const count = 5;
      for (let i = 0; i < count; i++) {
        // One in the middle, the others lean away from it.
        const angle = (i / (count - 1)) * Math.PI * 2 + r.range(-0.4, 0.4);
        const tall = i ? r.range(4, 9) : r.range(11, 16);
        const wide = tall * (i ? 0.13 : 0.11);
        const lean = i ? r.range(0.25, 0.6) : r.range(-0.12, 0.12);
        const turn = [0, -angle, -lean] as const;
        const along = (distance: number): [number, number, number] => [
          Math.cos(angle) * ((i ? wide * 1.3 : 0) + Math.sin(lean) * distance), Math.cos(lean) * distance, Math.sin(angle) * ((i ? wide * 1.3 : 0) + Math.sin(lean) * distance),
        ];
        // The foot goes on under the ground, because the slope is steep.
        b.add(new THREE.CylinderGeometry(wide, wide * 0.8, tall + 5, 6).toNonIndexed(), { paint: [deep, clear], at: along(tall / 2 - 2.5), turn, glow: 0.45, snow: 0 });
        b.add(new THREE.CylinderGeometry(0.02, wide, tall * 0.3, 6).toNonIndexed(), { paint: [clear, tip], at: along(tall * 1.15), turn, glow: 0.7, snow: 0.2 });
      }
      b.halo([0, 6, 0], deep, 15);
    },
  },
  /** A hut high above the valley, on a wall of stone. */
  chalet: {
    variants: 2,
    make: (b, r) => {
      const wall = r.pick([['#5a3423', '#8a5636'], ['#4a2c26', '#7a4a34']] as const);
      b.box(6.6, 6.4, 5.4, { paint: ['#3c4668', '#66749c'], at: [0, -2.9, 0], snow: 0 });
      b.box(5.8, 3, 4.6, { paint: wall, at: [0, 1.8, 0], snow: 0 });
      const gable = new THREE.Shape();
      gable.moveTo(-2.9, 0).lineTo(0, 2.3).lineTo(2.9, 0).lineTo(-2.9, 0);
      b.add(new THREE.ExtrudeGeometry(gable, { depth: 4.6, bevelEnabled: false }).translate(0, 3.3, -2.3), { paint: wall[1], snow: 0 });
      for (const side of [-1, 1]) b.box(4.5, 0.36, 6.4, { paint: SNOW, at: [side * 1.78, 4.55, 0], turn: [0, 0, -side * 0.67] });
      // A balcony with lights over the valley.
      b.box(6.4, 0.2, 1.3, { paint: WOOD, at: [0, 1.5, 2.9], snow: 0.4 });
      b.box(6.4, 0.12, 0.12, { paint: WOOD, at: [0, 2.3, 3.5], snow: 0 });
      for (const x of [-3.1, -1.5, 0, 1.5, 3.1]) b.box(0.12, 0.8, 0.12, { paint: WOOD, at: [x, 1.9, 3.5], snow: 0 });
      for (const x of [-1.8, 0, 1.8]) b.box(1, 1.1, 0.1, { paint: '#ffc561', at: [x, 2.45, 2.32], glow: 1.4 });
      b.box(0.9, 0.9, 0.1, { paint: '#ffdb9a', at: [0, 4.2, 2.34], glow: 1.3 });
      b.box(0.8, 1.9, 0.8, { paint: ['#5b3a38', '#8a5a52'], at: [1.6, 5, -0.9] });
      b.lights([[-3.6, 3.1, 3.3], [0, 5.9, 3.3], [3.6, 3.1, 3.3]], 15, FAIRY, 0.13);
      b.halo([0, 2.6, 3], '#ffb84a', 8);
    },
  },
  boat: {
    variants: 2,
    make: (b, r) => {
      const hull = r.pick(['#b8433b', '#3f6fa8', '#d99a4e']);
      const shape = new THREE.Shape();
      shape.moveTo(-1.3, 0).quadraticCurveTo(-1.5, 3, 0, 5.2).quadraticCurveTo(1.5, 3, 1.3, 0).lineTo(-1.3, 0);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1.4, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.2, bevelSegments: 2 });
      geometry.rotateX(Math.PI / 2).translate(0, 1.5, -2);
      b.add(geometry, { paint: ['#5e2b2a', hull] });
      b.block(1.7, 1.4, 1.7, 0.15, { paint: '#fff1de', at: [0, 2.2, -0.6] });
      for (const side of [-1, 1]) b.box(0.06, 0.55, 0.9, { paint: '#ffc561', at: [side * 0.87, 2.35, -0.6], glow: 1.3 });
      b.tube(0.07, 0.1, 6, { paint: WOOD, at: [0, 4.4, 0.9], snow: 0 }, 6);
      b.lights([[0, 1.9, -2], [0, 7.3, 0.9]], 11, FAIRY);
      b.lights([[0, 7.3, 0.9], [0, 1.9, 3.1]], 9, FAIRY);
      star(b, [0, 7.6, 0.9], 0.45);
      b.halo([0, 2.4, -0.6], '#ffb84a', 5);
    },
  },
  /** The church of the village: a tall spire, coloured windows and a star on top. */
  church: {
    variants: 2,
    make: (b, r) => {
      const [wall, roof] = r.pick([['#efe2cf', '#4a5f8c'], ['#e9d3c4', '#7c3f46']] as const);
      const stone = ['#8f8496', wall] as const;
      // The nave behind the tower; both stand on stone that goes on under the snow.
      b.box(6.4, 8, 10, { paint: stone, at: [0, 1, -4.4], snow: 0, glow: 0.13 });
      const gable = new THREE.Shape();
      gable.moveTo(-3.2, 0).lineTo(0, 4).lineTo(3.2, 0).lineTo(-3.2, 0);
      b.add(new THREE.ExtrudeGeometry(gable, { depth: 10, bevelEnabled: false }).translate(0, 5, -9.4), { paint: wall, snow: 0, glow: 0.13 });
      for (const side of [-1, 1]) b.box(5.4, 0.4, 10.6, { paint: SNOW, at: [side * 1.86, 7.05, -4.4], turn: [0, 0, -side * 0.896] });
      b.box(4.2, 16, 4.2, { paint: stone, at: [0, 5, 2], snow: 0, glow: 0.16 });
      b.box(4.7, 0.4, 4.7, { paint: SNOW, at: [0, 13, 2] });
      b.add(new THREE.ConeGeometry(3.1, 9, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), { paint: roof, at: [0, 17.6, 2], snow: 0.6, glow: 0.1 });
      star(b, [0, 23, 2], 0.8);
      const GLASS = ['#ff6a5a', '#ffd34d', '#6ad0ff', '#7ce08a', '#d58bff'];
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const z = -7.6 + i * 3;
        for (let part = 0; part < 3; part++) b.box(0.1, 0.8, 1, { paint: GLASS[(i * 2 + part + (side > 0 ? 1 : 0)) % 5]!, at: [side * 3.23, 1.7 + part * 0.84, z], glow: 1.2 });
        b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), { paint: '#ffd98a', at: [side * 3.23, 3.8, z], glow: 1.2 });
      }
      // The rose window, the door and the bell.
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        b.ball(0.34, { paint: GLASS[i % 5]!, at: [Math.cos(angle) * 0.82, 6.6 + Math.sin(angle) * 0.82, 4.1], scale: [1, 1, 0.3], glow: 1.3 }, 7);
      }
      b.ball(0.45, { paint: '#fff0b8', at: [0, 6.6, 4.1], scale: [1, 1, 0.3], glow: 1.5 }, 8);
      b.box(1.7, 2.8, 0.2, { paint: ['#4a2f24', '#7a4a34'], at: [0, 1.4, 4.12], snow: 0 });
      b.lights([[-1.1, 0.2, 4.3], [-1.1, 2.9, 4.3], [0, 3.6, 4.3], [1.1, 2.9, 4.3], [1.1, 0.2, 4.3]], 15, FAIRY, 0.1);
      for (const [x, z] of [[0, 4.12], [2.12, 2], [-2.12, 2]] as const) b.box(x ? 0.1 : 1.3, 2, x ? 1.3 : 0.1, { paint: '#ffc561', at: [x, 10.8, z], glow: 1.1 });
      b.halo([0, 1.6, 4.6], '#ffb84a', 9);
      b.halo([0, 23, 2], '#ffe27a', 9);
    },
  },
  /** Deer at the edge of the wood. They look up when the sleigh comes by. */
  deer: {
    variants: 3,
    make: (b, r) => {
      const count = r.int(2, 3);
      for (let i = 0; i < count; i++) {
        const small = i === count - 1 ? 0.68 : 1;
        const [ox, oz, turn] = [(i - (count - 1) / 2) * 2.4, r.range(-1, 1), r.range(-0.9, 0.9)];
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        /** Every part turns around the middle of its own deer. */
        const at = (x: number, y: number, z: number): [number, number, number] => [ox + (x * cos + z * sin) * small, y * small, oz + (z * cos - x * sin) * small];
        const coat: [string, string] = ['#8a5a38', '#b98455'];
        b.ball(0.5, { paint: coat, at: at(0, 1.45, 0), turn: [0, turn, 0], scale: [0.8 * small, 0.85 * small, 1.55 * small], snow: 0.3 }, 9);
        b.tube(0.17 * small, 0.27 * small, 1.05 * small, { paint: coat, at: at(0, 2.05, 0.78), turn: [0.5, turn, 0], snow: 0 }, 7);
        b.ball(0.24, { paint: coat, at: at(0, 2.6, 1.12), turn: [0, turn, 0], scale: [0.85 * small, 0.85 * small, 1.4 * small], snow: 0 }, 8);
        b.ball(0.09 * small, { paint: '#2a1c18', at: at(0, 2.54, 1.46), snow: 0 }, 5);
        b.ball(0.17 * small, { paint: '#fff6ec', at: at(0, 1.6, -0.8), snow: 0 }, 6);
        for (const [x, z] of [[-0.24, 0.52], [0.24, 0.52], [-0.24, -0.5], [0.24, -0.5]] as const) b.tube(0.08 * small, 0.06 * small, 1.5 * small, { paint: ['#4a2f24', '#8a5a38'], at: at(x, 0.65, z), snow: 0 }, 5);
        for (const side of [-1, 1]) {
          b.ball(0.13, { paint: coat, at: at(side * 0.27, 2.75, 0.98), turn: [0, turn, side * 0.5], scale: [1.3 * small, 0.6 * small, 0.5 * small], snow: 0 }, 5);
          b.ball(0.045 * small, { paint: '#1a1214', at: at(side * 0.18, 2.66, 1.26), snow: 0 }, 5);
          if (small === 1) for (const [x, y, lean, tall] of [[0.24, 3.1, 0.45, 0.8], [0.5, 3.4, 0.1, 0.55], [0.26, 3.42, -0.15, 0.45]] as const) b.tube(0.025, 0.045, tall, { paint: '#e0c9a0', at: at(side * x, y, 0.95), turn: [0, turn, -side * lean], snow: 0 }, 4);
        }
      }
    },
  },
  /** A fire in the wood, with people who warm their hands. */
  bonfire: {
    variants: 2,
    make: (b, r) => {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        b.tube(0.13, 0.16, 1.7, { paint: WOOD, at: [Math.cos(angle) * 0.42, 0.6, Math.sin(angle) * 0.42], turn: [Math.sin(angle) * -0.6, 0, Math.cos(angle) * 0.6], snow: 0 }, 6);
        b.ball(0.24, { paint: '#66749c', at: [Math.cos(angle + 0.5) * 1.15, 0.12, Math.sin(angle + 0.5) * 1.15] }, 5);
      }
      for (const [color, wide, tall, x] of [['#ff5a1f', 0.62, 2.1, 0], ['#ff9a2e', 0.44, 1.7, 0.16], ['#ffe27a', 0.26, 1.2, -0.1]] as const) b.add(new THREE.ConeGeometry(wide, tall, 7), { paint: color, at: [x, tall / 2 + 0.25, x * 0.6], glow: 2.2, sway: 0.14, snow: 0 });
      const count = 5;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + 0.3;
        villager(b, r.int(0, 4), [Math.sin(angle) * 2.5, 0, Math.cos(angle) * 2.5], angle + Math.PI, i === 2 ? 0.68 : r.range(0.9, 1.05), false);
      }
      b.halo([0, 1.2, 0], '#ff9a3a', 9);
    },
  },
  /** A tall ship that waits in the ice for the spring, with lights up to the tops of its masts. */
  ship: {
    variants: 3,
    make: (b, r) => {
      const hull = r.pick([['#3a1f22', '#8e3a34'], ['#1f2c42', '#3f6fa8'], ['#1f3a30', '#3d8560']] as const);
      const shape = new THREE.Shape();
      // Seen from above: a round stern and a sharp bow.
      shape.moveTo(-7, -1.6).quadraticCurveTo(-8.4, 0, -7, 1.6).lineTo(3, 2.3).quadraticCurveTo(7, 1.6, 9.4, 0).quadraticCurveTo(7, -1.6, 3, -2.3).lineTo(-7, -1.6);
      const body = new THREE.ExtrudeGeometry(shape, { depth: 5.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2, curveSegments: b.simple ? 4 : 10 });
      b.add(body.rotateX(-Math.PI / 2).translate(0, -2.4, 0), { paint: hull, snow: 0.7 });
      b.block(4, 1.7, 3.6, 0.2, { paint: '#8a5636', at: [-5.2, 4, 0] });
      for (const side of [-1, 1]) {
        b.box(16, 0.22, 0.12, { paint: '#ffd977', at: [-0.2, 2.5, side * 2.35], turn: [0, side * -0.02, 0], snow: 0, glow: 0.3 });
        for (const x of [-6.2, -4.9, -3.6]) b.box(0.7, 0.8, 0.1, { paint: '#ffc561', at: [x, 4.05, side * 1.83], glow: 1.5 });
        for (const x of [-1.6, 0, 1.6, 3.2]) b.ball(0.24, { paint: '#ffcf80', at: [x, 1.5, side * 2.5], glow: 1.3, snow: 0 }, 6);
      }
      b.tube(0.08, 0.16, 5.4, { paint: WOOD, at: [11, 4.2, 0], turn: [0, 0, -1.15], snow: 0 }, 6);
      const masts = [[-3.4, 11], [0.8, 14], [4.8, 11.5]] as const;
      for (const [x, top] of masts) {
        b.tube(0.1, 0.2, top, { paint: WOOD, at: [x, top / 2 + 2, 0], snow: 0 }, 6);
        for (const [share, wide] of [[0.45, 4.4], [0.78, 3]] as const) {
          const y = 2 + top * share;
          // The sails are furled; snow lies on them.
          b.tube(0.09, 0.09, wide * 1.5, { paint: WOOD, at: [x, y, 0], turn: [Math.PI / 2, 0, 0], snow: 0 }, 5);
          b.add(new THREE.CapsuleGeometry(0.3, wide * 1.2, 3, 6), { paint: ['#cdbfa8', '#fff6ec'], at: [x + 0.12, y + 0.24, 0], turn: [Math.PI / 2, 0, 0] });
        }
        star(b, [x, top + 2.4, 0], 0.55);
        for (const side of [-1, 1]) b.lights([[x, top + 1.9, 0], [x, 3.2, side * 2.3]], 10, FAIRY, 0.13);
      }
      b.lights([[-7.4, 5, 0], [-3.4, 13, 0], [0.8, 16, 0], [4.8, 13.5, 0], [12.6, 5.2, 0]], 34, FAIRY, 0.14, 0);
      b.halo([-5, 4, 0], '#ffb84a', 10);
      b.halo([0.8, 16.4, 0], '#ffe27a', 7);
    },
  },
  lighthouse: {
    variants: 1,
    make: (b) => {
      for (let i = 0; i < 6; i++) {
        b.tube(1.9 - (i + 1) * 0.15, 1.9 - i * 0.15, 2.4, { paint: i % 2 ? '#fff6ec' : '#d23b3b', at: [0, 1.2 + i * 2.4, 0], snow: 0 }, 16);
      }
      b.tube(1.5, 1.5, 0.25, { paint: '#26304a', at: [0, 14.5, 0] }, 16);
      b.tube(0.75, 0.75, 1.6, { paint: '#fff0b8', at: [0, 15.4, 0], glow: 3 }, 10);
      b.tube(0.1, 1.2, 1.2, { paint: '#d23b3b', at: [0, 16.8, 0] }, 14);
      for (const y of [3, 7, 11]) b.box(0.6, 0.9, 0.2, { paint: '#ffc561', at: [0, y, 1.75 - y * 0.065], glow: 1.4 });
      b.halo([0, 15.4, 0], '#fff0b8', 18);
    },
  },
  stall: {
    variants: 2,
    make: (b, r) => {
      const stripe = r.pick(['#d8323c', '#2f8f5b', '#3f6fd8']);
      b.box(3.6, 1.1, 1.8, { paint: WOOD, at: [0, 0.55, 0], snow: 0 });
      b.box(3.6, 0.1, 2.1, { paint: '#a9764c', at: [0, 1.15, 0.1], snow: 0 });
      for (const x of [-1.7, 1.7]) b.box(0.14, 3, 0.14, { paint: WOOD, at: [x, 1.5, 0.8], snow: 0 });
      b.box(3.6, 2.2, 0.1, { paint: '#ffcf80', at: [0, 2, -0.8], glow: 0.6 });
      for (let i = 0; i < 8; i++) b.box(0.48, 0.12, 2.6, { paint: i % 2 ? '#fff6ec' : stripe, at: [-1.68 + i * 0.48, 3.15, 0.2], turn: [0.28, 0, 0], snow: 0.55 });
      for (let i = 0; i < 7; i++) b.ball(0.17, { paint: r.pick(['#ff7a3c', '#ffd34d', '#e2304a', '#fff6ec']), at: [-1.5 + i * 0.5, 1.33, 0.4], snow: 0 }, 7);
      b.lights([[-1.8, 2.7, 1.5], [1.8, 2.7, 1.5]], 11, FAIRY, 0.1, 0.25);
      b.halo([0, 2, 0.6], '#ffb04a', 6);
    },
  },
  skyscraper: {
    variants: 4,
    make: (b, r) => {
      const height = r.range(14, 30);
      const w = r.range(7, 10);
      const wall = r.pick(['#3a2f58', '#4a3350', '#2f3a5c', '#5a3a48']);
      b.box(w, height, w, { paint: ['#241c3a', wall], at: [0, height / 2, 0], snow: 0 });
      b.box(w * 0.6, 3, w * 0.6, { paint: wall, at: [0, height + 1.5, 0] });
      for (let y = 2; y < height - 1; y += 2.1) {
        for (let i = 0; i < 4; i++) {
          const x = -w / 2 + (i + 0.5) * (w / 4);
          for (const [px, pz, turn] of [[x, w / 2, 0], [w / 2, x, Math.PI / 2], [-w / 2, x, Math.PI / 2]] as const) {
            const on = r.chance(0.62);
            b.box(w * 0.14, 1.1, 0.08, { paint: on ? r.pick(['#ffc561', '#ffdb9a', '#ffb36b', '#9fd8ff']) : '#1a1530', at: [px, y, pz], turn: [0, turn, 0], glow: on ? 0.95 : 0.001 });
          }
        }
      }
      b.lights([[-w / 2, height, w / 2 + 0.1], [w / 2, height, w / 2 + 0.1]], 12, FAIRY, 0.16);
      if (r.chance(0.6)) {
        star(b, [0, height + 4.6, 0], 1.5);
        b.halo([0, height + 4.6, 0], '#ffe27a', 9);
      }
    },
  },
  peak: {
    variants: 3,
    make: (b, r) => {
      const height = r.range(24, 42);
      const cone = new THREE.ConeGeometry(height * 0.5, height, 9, 5);
      const position = cone.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const k = Math.sin(position.getX(i) * 1.3 + position.getY(i) * 0.7) * Math.cos(position.getZ(i) * 1.1 + height) * height * 0.05;
        position.setXYZ(i, position.getX(i) + k, position.getY(i), position.getZ(i) - k);
      }
      // The foot goes straight down, deep into uneven ground.
      for (let i = 0; i < position.count; i++) if (position.getY(i) < -height / 2 + 0.1) position.setY(i, -height / 2 - 16);
      const jagged = cone.toNonIndexed();
      jagged.computeVertexNormals();
      b.add(jagged, { paint: ['#5a4688', '#b79be0'], at: [0, height / 2 - 3, 0] });
    },
  },
  igloo: {
    variants: 1,
    make: (b) => {
      b.add(new THREE.SphereGeometry(2.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), { paint: ['#a9c4ee', '#ffffff'] });
      b.tube(1, 1, 1.6, { paint: SNOW, at: [0, 0.35, 2.4], turn: [Math.PI / 2, 0, 0] }, 12);
      b.tube(0.72, 0.72, 1.7, { paint: '#ffb04a', at: [0, 0.35, 2.42], turn: [Math.PI / 2, 0, 0], glow: 1.2 }, 12);
      b.lights([[-1.1, 0.4, 3.24], [0, 1.45, 3.24], [1.1, 0.4, 3.24]], 9, FAIRY);
      b.halo([0, 0.8, 3.2], '#ffab4a', 5);
    },
  },
  people: {
    variants: 5,
    make: (b, r) => {
      const count = r.int(2, 4);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 1.4 - 0.7;
        villager(b, r.int(0, 4), [Math.sin(angle) * 1.1, 0, Math.cos(angle) * 0.9], angle * 0.5, i === count - 1 ? 0.68 : r.range(0.9, 1.05), r.chance(0.6));
      }
      b.halo([0, 1.2, 0.6], '#ffb04a', 3);
    },
  },
  skaters: {
    variants: 2,
    make: (b, r) => {
      // Traces on the ice, and people going round on them.
      for (const radius of [2.2, 3.1]) b.ring(radius, 0.05, { paint: '#d8f4ff', at: [0, 0.12, 0], turn: [Math.PI / 2, 0, 0], glow: 0.2, snow: 0 }, 32);
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + r.range(-0.2, 0.2);
        const radius = i % 2 ? 2.2 : 3.1;
        const speed = i % 2 ? 0.85 : -0.6;
        villager(b, i, [Math.cos(angle) * radius, 0.1, Math.sin(angle) * radius], (speed > 0 ? 0 : Math.PI) - angle, 0.85, i % 3 === 0, [speed, 0, 0]);
      }
    },
  },
  carousel: {
    variants: 1,
    make: (b) => {
      const spin = [0.55, 0, 0] as const;
      b.tube(3.4, 3.6, 0.5, { paint: '#a83248', at: [0, 0.25, 0], snow: 0 }, 20);
      b.tube(3.42, 3.42, 0.14, { paint: '#ffd34d', at: [0, 0.5, 0], glow: 0.4 }, 20);
      b.tube(0.7, 0.7, 4, { paint: '#fff1de', at: [0, 2.4, 0], glow: 0.35, spin }, 12);
      for (let i = 0; i < 12; i++) {
        b.add(new THREE.CylinderGeometry(0.15, 3.7, 1.7, 3, 1, true, (i / 12) * Math.PI * 2, Math.PI / 6), { paint: i % 2 ? '#fff6ec' : '#e2304a', at: [0, 5.1, 0], glow: 0.15, snow: 0, spin });
        const angle = (i / 12) * Math.PI * 2;
        b.ball(0.13, { paint: i % 2 ? '#ffd34d' : '#ffffff', at: [Math.cos(angle) * 3.7, 4.2, Math.sin(angle) * 3.7], glow: 3, blink: 1 + (i % 3), spin }, 6);
      }
      star(b, [0, 6.5, 0], 0.5);
      const coats = ['#ffffff', '#ffb0c0', '#b8dcff', '#ffe2a0', '#c8f0c8', '#e0c8ff'];
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const [x, z, y] = [Math.cos(angle) * 2.6, Math.sin(angle) * 2.6, 1.6 + (i % 2) * 0.4];
        const horse = { paint: coats[i]!, turn: [0, -angle, 0] as [number, number, number], snow: 0, glow: 0.12, spin };
        b.tube(0.05, 0.05, 3.7, { paint: '#ffd34d', at: [x, 2.35, z], glow: 0.3, spin }, 6);
        b.ball(0.38, { ...horse, at: [x, y, z], scale: [0.7, 0.8, 1.5] }, 9);
        const [fx, fz] = [-Math.sin(angle) * 0.62, Math.cos(angle) * 0.62];
        b.ball(0.22, { ...horse, at: [x + fx, y + 0.5, z + fz], scale: [0.7, 1.4, 0.9] }, 8);
        b.box(0.4, 0.14, 0.42, { paint: '#d8323c', at: [x, y + 0.32, z], turn: [0, -angle, 0], snow: 0, spin });
        for (const end of [-1, 1]) b.tube(0.06, 0.06, 0.7, { ...horse, at: [x + fx * end * 0.6, y - 0.5, z + fz * end * 0.6] }, 5);
      }
      b.halo([0, 3, 0], '#ffc46b', 11);
    },
  },
  ferrisWheel: {
    variants: 1,
    make: (b) => {
      const height = 13.5;
      const radius = 11;
      const spin = [0, 0.16, height] as const;
      for (const z of [-0.9, 0.9]) {
        b.ring(radius, 0.16, { paint: '#cfd8f4', at: [0, height, z], snow: 0, spin }, 48);
        for (let i = 0; i < 12; i++) {
          const angle = (i / 12) * Math.PI * 2;
          b.box(0.12, radius, 0.12, { paint: '#aab8e0', at: [Math.cos(angle) * radius * 0.5, height + Math.sin(angle) * radius * 0.5, z], turn: [0, 0, angle - Math.PI / 2], snow: 0, spin });
        }
        for (const side of [-1, 1]) b.pipe([[side * 6, 0, z * 1.8], [0, height, z * 1.4]], 0.24, { paint: '#5b6698', snow: 0 }, 1);
      }
      const cabins = ['#e2304a', '#ffd34d', '#2f9f62', '#3f7fe8', '#a650dc', '#ff8a3c'];
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const at = [Math.cos(angle) * radius, height + Math.sin(angle) * radius, 0] as const;
        b.ball(1.05, { paint: cabins[i % 6]!, at, scale: [0.9, 1, 0.9], snow: 0, spin }, 12);
        b.tube(0.97, 0.97, 0.5, { paint: '#ffe0a0', at, turn: [Math.PI / 2, 0, 0], glow: 1.1, spin }, 12);
      }
      for (let i = 0; i < 48; i++) {
        const angle = (i / 48) * Math.PI * 2;
        b.ball(0.2, { paint: ['#ff5a6e', '#ffe08a', '#6fd0ff'][i % 3]!, at: [Math.cos(angle) * radius, height + Math.sin(angle) * radius, 1.1], glow: 2.8, blink: 1 + (i % 6) * 1.1, spin }, 5);
      }
      star(b, [0, height, 1.5], 1.3);
      b.box(6, 0.5, 5, { paint: '#5b6698', at: [0, 0.25, 0] });
      b.halo([0, height, 0], '#ffb8d0', 16);
    },
  },
  windmill: {
    variants: 2,
    make: (b, r) => {
      const wall = r.pick(['#e8dccb', '#c9604f']);
      b.tube(1.7, 2.9, 8, { paint: [wall, wall], at: [0, 4, 0], snow: 0 }, 12);
      for (const y of [2.6, 5.4]) b.tube(2.9 - y * 0.15 + 0.1, 2.9 - y * 0.15 + 0.12, 0.2, { paint: '#fff6ec', at: [0, y, 0] }, 12);
      b.add(new THREE.SphereGeometry(1.95, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), { paint: '#5b3440', at: [0, 8, 0], scale: [1, 1.1, 1] });
      for (const [x, y] of [[-0.8, 1.9], [0.8, 1.9], [0, 4.6]] as const) b.box(0.7, 0.9, 0.2, { paint: '#ffc561', at: [x, y, 2.72 - y * 0.145], turn: [-0.15, 0, 0], glow: 1.2 });
      const spin = [0, 0.7, 8.2] as const;
      b.tube(0.3, 0.3, 1, { paint: '#6d4630', at: [0, 8.2, 2.3], turn: [Math.PI / 2, 0, 0], snow: 0, spin }, 8);
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + 0.4;
        const out = (d: number, aside = 0): [number, number, number] => [Math.cos(angle) * d - Math.sin(angle) * aside, 8.2 + Math.sin(angle) * d + Math.cos(angle) * aside, 2.7];
        const turn: [number, number, number] = [0, 0, angle];
        b.box(5.8, 0.18, 0.14, { paint: '#6d4630', at: out(2.9), turn, snow: 0, spin });
        b.box(4.4, 1.1, 0.06, { paint: '#fff6ec', at: out(3.5, 0.62), turn, glow: 0.08, snow: 0, spin });
        for (let n = 0; n < 5; n++) b.ball(0.12, { paint: ['#ff5a6e', '#ffe08a', '#7dff9a'][n % 3]!, at: out(1.4 + n, 0), glow: 2.6, blink: 1 + n, spin }, 5);
      }
      b.halo([0, 2, 3], '#ffb04a', 6);
    },
  },
  banner: {
    variants: 1,
    make: (b) => {
      for (const x of [-3.4, 3.4]) b.tube(0.1, 0.14, 5.2, { paint: '#26304a', at: [x, 2.6, 0], snow: 0 }, 7);
      b.lights([[-3.4, 5.1, 0], [3.4, 5.1, 0]], 19, FAIRY, 0.14, 0.9);
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7;
        b.add(new THREE.ConeGeometry(0.34, 0.75, 3), { paint: ['#e2304a', '#ffd34d', '#2f8f5b', '#fff6ec'][i % 4]!, at: [-3.4 + t * 6.8, 4.55 - Math.sin(t * Math.PI) * 0.9, 0], turn: [Math.PI, 0, 0], scale: [1, 1, 0.15], sway: 0.05, snow: 0 });
      }
    },
  },
};

export const propVariants = (kind: PropKind): number => MAKERS[kind].variants;

export const buildProp = (kind: PropKind, variant: number, land: LandLook, simple = false): Model => {
  const b = new Builder(simple);
  MAKERS[kind].make(b, Random.for(17, kind.length, kind.charCodeAt(0), variant), land);
  return b.build();
};

/** The wreath to fly through: fir branches, berries, lights and a bow. The middle is the origin. */
export const wreathRing = (b: Builder): void => {
  const radius = 3.9;
  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * Math.PI * 2;
    for (const layer of [0, 1, 2]) {
      const lean = angle + 0.9 + (layer - 1) * 0.5;
      const r = radius + (layer - 1) * 0.42;
      b.add(new THREE.ConeGeometry(0.2, 1.15, 5), {
        paint: layer === 1 ? ['#2f8a56', '#6fd08c'] : ['#14502f', '#3b9a60'],
        at: [Math.cos(angle) * r, Math.sin(angle) * r, (layer - 1) * 0.16 + (i % 2) * 0.12], turn: [(i % 3 - 1) * 0.3, 0, lean], glow: 0.12, snow: layer === 1 ? 0.5 : 0,
      });
    }
    if (i % 4 === 0) b.ball(0.24, { paint: '#ff3b4b', at: [Math.cos(angle) * radius, Math.sin(angle) * radius, 0.4], glow: 0.5, snow: 0 }, 8);
    if (i % 4 === 2) b.ball(0.16, { paint: '#ffe08a', at: [Math.cos(angle) * radius, Math.sin(angle) * radius, 0.42], glow: 3, blink: 1 + (i % 3) }, 6);
  }
  const bow = { paint: ['#b01c30', '#ff4d62'] as [string, string], glow: 0.25, snow: 0 };
  for (const side of [-1, 1]) {
    b.add(new THREE.SphereGeometry(0.75, 10, 8), { ...bow, at: [side * 0.85, -radius, 0.5], scale: [1.15, 0.72, 0.4], turn: [0, 0, side * 0.35] });
    b.box(0.42, 1.7, 0.1, { ...bow, at: [side * 0.5, -radius - 1.1, 0.4], turn: [0, 0, side * 0.35] });
  }
  b.ball(0.36, { ...bow, at: [0, -radius, 0.7] }, 9);
};
