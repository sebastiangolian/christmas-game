import * as THREE from 'three';
import { HOUSES, type HouseKind } from '../../game/houses';
import { Builder, type Model } from '../builder';

interface Colors {
  wall: string;
  trim: string;
  roof: string;
  door: string;
  window: string;
}

const LOOKS: Record<HouseKind, readonly Colors[]> = {
  cottage: [
    { wall: '#b8433b', trim: '#fff1de', roof: '#5a2f38', door: '#2f6b4f', window: '#ffc561' },
    { wall: '#3f6fa8', trim: '#f4f0e6', roof: '#2d3a5e', door: '#c8443c', window: '#ffd07a' },
    { wall: '#d99a4e', trim: '#fff6e6', roof: '#6b3b2c', door: '#7a2d2d', window: '#ffcf70' },
    { wall: '#4b8a6d', trim: '#f7f0df', roof: '#33443e', door: '#d15a3c', window: '#ffbe58' },
  ],
  cabin: [
    { wall: '#8a5636', trim: '#5e3722', roof: '#43322f', door: '#b13a32', window: '#ffb84f' },
    { wall: '#75492f', trim: '#4d2e1e', roof: '#374239', door: '#2f6b4f', window: '#ffc561' },
    { wall: '#9a6a44', trim: '#60402a', roof: '#54302c', door: '#3c5f94', window: '#ffb347' },
  ],
  townhouse: [
    { wall: '#d8745a', trim: '#fff3e2', roof: '#5b3440', door: '#28546b', window: '#ffcb6b' },
    { wall: '#e0b45c', trim: '#fff7e8', roof: '#50392f', door: '#8c2f35', window: '#ffd98a' },
    { wall: '#5e86b8', trim: '#f6f3ea', roof: '#33405f', door: '#e0a63c', window: '#ffc561' },
    { wall: '#b75f86', trim: '#fff0ee', roof: '#4a2f4c', door: '#2f5d62', window: '#ffd07a' },
  ],
  gingerbread: [
    { wall: '#a9652f', trim: '#fff6ec', roof: '#8a4a22', door: '#e2475b', window: '#ffd36b' },
    { wall: '#b87238', trim: '#ffe3ec', roof: '#7c3f1e', door: '#54b58a', window: '#ffc95e' },
  ],
  lodge: [
    { wall: '#7d4c34', trim: '#c89a63', roof: '#34424f', door: '#a8382f', window: '#ffb84f' },
    { wall: '#6b5148', trim: '#b98d5c', roof: '#4b2d33', door: '#2f6b4f', window: '#ffc561' },
  ],
  highrise: [
    { wall: '#6d5a86', trim: '#efe4f4', roof: '#3a2f52', door: '#d15a3c', window: '#ffc561' },
    { wall: '#a35b52', trim: '#f8e8da', roof: '#4a2c34', door: '#2f5d62', window: '#ffd58a' },
    { wall: '#4f6f8a', trim: '#e8eef2', roof: '#2c3b52', door: '#c8443c', window: '#ffbe58' },
  ],
  // The roof is a tall soft hat.
  elfhouse: [
    { wall: '#f2e2cc', trim: '#7a4a32', roof: '#c22a3c', door: '#2f7a55', window: '#ffc561' },
    { wall: '#e6d2e8', trim: '#5e3f7c', roof: '#2f8f5b', door: '#c8443c', window: '#ffd07a' },
    { wall: '#d2e2f2', trim: '#3a4f86', roof: '#e0912e', door: '#a8382f', window: '#ffcf70' },
    { wall: '#f4e6c0', trim: '#7a4a32', roof: '#4868bc', door: '#2f7a55', window: '#ffb84f' },
  ],
  // A present with windows; the roof is the ribbon.
  giftbox: [
    { wall: '#c22a3c', trim: '#fff1de', roof: '#ffd34d', door: '#7a2434', window: '#ffd07a' },
    { wall: '#2f8f62', trim: '#fff6e6', roof: '#ff5a72', door: '#1f5a40', window: '#ffcf70' },
    { wall: '#4460c0', trim: '#f4f0e6', roof: '#ffe9b0', door: '#2b3f86', window: '#ffc561' },
    { wall: '#8a4fb8', trim: '#fff0ff', roof: '#8fffe0', door: '#5b3080', window: '#ffd98a' },
  ],
  // The roof is the icing.
  cupcake: [
    { wall: '#e2476f', trim: '#fff3f7', roof: '#ffb3d2', door: '#7a3b24', window: '#ffd36b' },
    { wall: '#3aa88c', trim: '#f4fff9', roof: '#fff0c8', door: '#c8443c', window: '#ffcf70' },
    { wall: '#7a58c8', trim: '#f7f0ff', roof: '#a8e4ff', door: '#e2475b', window: '#ffd98a' },
    { wall: '#8a4a2c', trim: '#ffe9d2', roof: '#ff8fb0', door: '#35806a', window: '#ffc95e' },
  ],
};

const FAIRY = ['#ff4b4b', '#ffd34d', '#58e07c', '#5aa8ff', '#ff7ae0'];
const SNOW: [string, string] = ['#c9d9ff', '#ffffff'];

/** A lit window with a frame, a cross and snow on the sill, on the side the angle points to. */
const windowAt = (b: Builder, c: Colors, at: [number, number, number], turn: number, w = 0.85, h = 1.05, glow = 1.15): void => {
  const out = (d: number, y = 0): [number, number, number] => [at[0] + Math.sin(turn) * d, at[1] + y, at[2] + Math.cos(turn) * d];
  const t: [number, number, number] = [0, turn, 0];
  b.box(w + 0.24, h + 0.24, 0.1, { paint: c.trim, at: out(0.02), turn: t, snow: 0 });
  b.box(w, h, 0.1, { paint: [c.window, '#ffe9b0'], at: out(0.05), turn: t, glow });
  if (b.simple) {
    b.box(w + 0.34, 0.16, 0.28, { paint: SNOW, at: out(0.12, -h / 2 - 0.1), turn: t });
    return;
  }
  b.box(0.07, h, 0.06, { paint: c.trim, at: out(0.11), turn: t, snow: 0 });
  b.box(w, 0.07, 0.06, { paint: c.trim, at: out(0.11), turn: t, snow: 0 });
  b.block(w + 0.34, 0.16, 0.28, 0.07, { paint: SNOW, at: out(0.12, -h / 2 - 0.1), turn: t });
};

const wreath = (b: Builder, at: [number, number, number], size = 0.32): void => {
  b.ring(size, size * 0.34, { paint: ['#1f6a3c', '#3fa05c'], at, snow: 0.3 }, 12);
  b.ball(size * 0.3, { paint: '#ff3b3b', at: [at[0], at[1] - size, at[2] + 0.1], glow: 0.5 }, 6);
};

/** Two roof slopes with a thick snow blanket. The ridge runs along the flight. */
const gable = (b: Builder, w: number, d: number, walls: number, ridge: number, c: Colors, candy = false): void => {
  const rise = ridge - walls;
  const half = w / 2 + 0.55;
  const slope = Math.hypot(half, rise + 0.35);
  const angle = Math.atan2(rise + 0.35, half);
  for (const side of [-1, 1]) {
    const turn: [number, number, number] = [0, 0, -side * angle];
    const middle = (lift: number): [number, number, number] => [
      side * (half / 2 + Math.sin(angle) * lift), ridge - (rise + 0.35) / 2 + Math.cos(angle) * lift, 0,
    ];
    b.box(slope, 0.2, d + 0.9, { paint: c.roof, at: middle(0), turn, snow: 0 });
    b.block(slope * 0.98, 0.42, d + 1.05, 0.18, { paint: SNOW, at: middle(0.24), turn });
    // Icicles under the eaves.
    for (let i = 0; i < 6 && !b.simple; i++) {
      const z = -d / 2 - 0.2 + (i + 0.5) * ((d + 0.4) / 6);
      const length = 0.3 + ((i * 7) % 4) * 0.13;
      b.tube(0.07, 0, length, { paint: '#cfe6ff', at: [side * (half - 0.04), walls - 0.42 - length / 2, z], glow: 0.12 }, 5);
    }
    b.lights([[side * (half + 0.06), walls - 0.2, -d / 2 - 0.4], [side * (half + 0.06), walls - 0.2, d / 2 + 0.4]], 9, FAIRY);
    for (const end of [-1, 1]) {
      const z = end * (d / 2 + 0.52);
      b.lights([[side * (half - 0.05), walls - 0.15, z], [side * 0.12, ridge + 0.05, z]], 8, candy ? ['#ff4b6b', '#ffffff'] : FAIRY);
    }
  }
  b.block(0.9, 0.4, d + 1.05, 0.18, { paint: SNOW, at: [0, ridge + 0.22, 0] });
  // Triangles between walls and roof.
  const triangle = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
  const wall = new THREE.ExtrudeGeometry(triangle, { depth: d - 0.02, bevelEnabled: false });
  b.add(wall, { paint: c.wall, at: [0, walls, -d / 2 + 0.01], snow: 0 });
};

const chimney = (b: Builder, kind: HouseKind, from: number): void => {
  const { x, y, z } = HOUSES[kind].chimney;
  const height = y - from;
  b.box(1.35, height, 1.35, { paint: ['#7c3b34', '#a4523f'], at: [x, from + height / 2, z], snow: 0 });
  for (let row = 0; row < Math.floor(height / 0.45) && !b.simple; row++) {
    b.box(1.4, 0.06, 1.4, { paint: '#d9b9a4', at: [x, from + 0.3 + row * 0.45, z], snow: 0 });
  }
  // A rim of snow around a warm opening.
  for (const [dx, dz, w, d] of [[0, 0.68, 1.75, 0.4], [0, -0.68, 1.75, 0.4], [0.68, 0, 0.4, 1.75], [-0.68, 0, 0.4, 1.75]] as const) {
    b.block(w, 0.36, d, 0.14, { paint: SNOW, at: [x + dx, y, z + dz] });
  }
  b.box(1, 0.1, 1, { paint: '#ff8a3c', at: [x, y - 0.12, z], glow: 1.4 });
};

const door = (b: Builder, c: Colors, z: number, end: number): void => {
  b.box(1.35, 2.1, 0.12, { paint: c.trim, at: [0, 1.05, z], snow: 0 });
  b.box(1.05, 1.9, 0.14, { paint: c.door, at: [0, 0.95, z + end * 0.03], snow: 0 });
  wreath(b, [0, 1.35, z + end * 0.16], 0.26);
  b.block(2.2, 0.26, 0.9, 0.1, { paint: SNOW, at: [0, 2.34, z + end * 0.35] });
  b.block(1.9, 0.24, 0.9, 0.08, { paint: SNOW, at: [0, 0.06, z + end * 0.5] });
  b.ball(0.14, { paint: '#ffd58a', at: [end * 0.95, 1.85, z + end * 0.2], glow: 3 }, 6);
};

const cottageLike = (b: Builder, kind: HouseKind, c: Colors): void => {
  const { width: w, depth: d, walls, ridge } = HOUSES[kind];
  b.box(w, walls + 0.8, d, { paint: [c.wall, c.wall], at: [0, (walls - 0.8) / 2, 0], snow: 0 });
  gable(b, w, d, walls, ridge, c, kind === 'gingerbread');
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) b.box(0.26, walls, 0.26, { paint: c.trim, at: [(x * w) / 2, walls / 2, (z * d) / 2], snow: 0 });
    b.box(0.12, 0.2, d, { paint: c.trim, at: [(x * w) / 2, 0.35, 0], snow: 0 });
  }
  for (const end of [1, -1]) {
    const z = (end * d) / 2;
    const turn = end > 0 ? 0 : Math.PI;
    door(b, c, z, end);
    const floors = walls > 4.5 ? [1.6, 4.1] : [1.6];
    floors.forEach((y, floor) => {
      windowAt(b, c, [-w * 0.31, y, z], turn);
      windowAt(b, c, [w * 0.31, y, z], turn);
      if (floor > 0) windowAt(b, c, [0, y, z], turn);
    });
    if (ridge - walls > 2.2) windowAt(b, c, [0, walls + 0.75, z], turn, 0.8, 0.85);
    else wreath(b, [0, walls + 0.7, z + end * 0.12], 0.36);
  }
  for (const side of [-1, 1]) {
    for (const y of walls > 4.5 ? [1.6, 4.1] : [1.6]) {
      for (const z of [-d * 0.26, d * 0.26]) windowAt(b, c, [(side * w) / 2, y, z], (side * Math.PI) / 2);
    }
  }
};

const LOG = new THREE.CylinderGeometry(0.24, 0.24, 1, 7);
const BEAM = new THREE.BoxGeometry(0.36, 1, 0.4);

const logs = (b: Builder, kind: HouseKind, c: Colors): void => {
  const { width: w, depth: d, walls } = HOUSES[kind];
  const log = b.simple ? BEAM : LOG;
  for (let y = 0.15; y < walls; y += b.simple ? 0.88 : 0.44) {
    for (const side of [-1, 1]) {
      b.add(log, { paint: c.wall, at: [0, y, (side * d) / 2], turn: [0, 0, Math.PI / 2], scale: [1, w + 0.7, 1], snow: 0 });
      b.add(log, { paint: c.wall, at: [(side * w) / 2, y + 0.2, 0], turn: [Math.PI / 2, 0, 0], scale: [1, d + 0.7, 1], snow: 0 });
    }
  }
};

const icing = (b: Builder, kind: HouseKind): void => {
  if (b.simple) return;
  const { width: w, depth: d, walls } = HOUSES[kind];
  const sweets = ['#ff5a7a', '#ffd34d', '#6ed6a0', '#7ab8ff', '#ffffff'];
  for (const end of [1, -1]) {
    const z = (end * d) / 2 + end * 0.08;
    for (let i = 0; i < 9; i++) {
      const x = -w / 2 + 0.35 + (i * (w - 0.7)) / 8;
      b.ball(0.2, { paint: sweets[i % 5]!, at: [x, walls - 0.05, z], scale: [1, 1, 0.6], snow: 0 }, 7);
      b.ball(0.3, { paint: '#ffffff', at: [x, 0.05, z], scale: [1.2, 0.7, 0.7] }, 7);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        b.tube(0.17, 0.17, 0.42, { paint: i % 2 ? '#ffffff' : '#e2304a', at: [side * (w / 2 + 0.02), 0.25 + i * 0.42, z], snow: 0 }, 8);
      }
    }
  }
};

const highrise = (b: Builder, c: Colors): void => {
  const { width: w, depth: d, walls, ridge } = HOUSES.highrise;
  b.box(w, walls + 0.8, d, { paint: c.wall, at: [0, (walls - 0.8) / 2, 0], snow: 0 });
  b.box(w + 0.5, 0.35, d + 0.5, { paint: c.trim, at: [0, walls, 0] });
  b.box(w - 0.6, ridge - walls, d - 0.6, { paint: c.roof, at: [0, (walls + ridge) / 2, 0], snow: 0 });
  b.block(w - 0.3, 0.4, d - 0.3, 0.18, { paint: SNOW, at: [0, ridge + 0.1, 0] });
  for (const y of [1.6, 3.9, 6.2]) {
    b.box(w + 0.16, 0.14, d + 0.16, { paint: c.trim, at: [0, y + 1.15, 0] });
    for (const end of [1, -1]) {
      for (const x of [-1.9, 0, 1.9]) if (y > 2 || x) windowAt(b, c, [x, y, (end * d) / 2], end > 0 ? 0 : Math.PI);
      for (const z of [-1.7, 0, 1.7]) windowAt(b, c, [(end * w) / 2, y, z], (end * Math.PI) / 2);
    }
  }
  for (const end of [1, -1]) {
    door(b, c, (end * d) / 2, end);
    b.lights([[-w / 2, walls + 0.1, (end * d) / 2 + end * 0.3], [w / 2, walls + 0.1, (end * d) / 2 + end * 0.3]], 12, FAIRY, 0.11);
    b.lights([[(end * w) / 2 + end * 0.3, walls + 0.1, -d / 2], [(end * w) / 2 + end * 0.3, walls + 0.1, d / 2]], 12, FAIRY, 0.11);
  }
};

/** A paper case with lit windows, and icing in a spiral with a cherry on top. */
const cupcake = (b: Builder, c: Colors): void => {
  const { walls, ridge } = HOUSES.cupcake;
  const bottom = 2.35;
  const top = 3.05;
  // Two folded cases, each showing where the other one goes in.
  const folds = b.simple ? 14 : 26;
  [c.wall, c.trim].forEach((paint, other) => {
    const paper = new THREE.CylinderGeometry(top, bottom, walls + 0.6, folds * 2, 1, true);
    const position = paper.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      if ((i % (folds * 2 + 1)) % 2 === other) continue;
      position.setXYZ(i, position.getX(i) * 0.9, position.getY(i), position.getZ(i) * 0.9);
    }
    paper.computeVertexNormals();
    b.add(paper, { paint, at: [0, walls / 2 - 0.3, 0], snow: 0 });
  });
  // Icing: thinner and thinner rings.
  const layers = [[3.05, 0.95, walls + 0.25], [2.35, 0.9, walls + 1.35], [1.55, 0.85, walls + 2.4], [0.75, 0.7, walls + 3.3]] as const;
  const pale = new THREE.Color(c.roof).lerp(new THREE.Color('#ffffff'), 0.55);
  for (const [radius, thick, y] of layers) {
    b.add(new THREE.TorusGeometry(radius * 0.78, thick, b.simple ? 5 : 9, b.simple ? 12 : 26), { paint: [c.roof, pale], at: [0, y, 0], turn: [Math.PI / 2, 0, 0], glow: 0.06, snow: 0.45 });
    b.ball(radius * 0.8, { paint: c.roof, at: [0, y, 0], scale: [1, 0.55, 1], snow: 0.3 }, 12);
  }
  b.ball(0.62, { paint: ['#b0122c', '#ff4058'], at: [0, ridge + 0.55, 0], glow: 0.3, snow: 0.2 }, 12);
  b.pipe([[0, ridge + 1, 0], [0.12, ridge + 1.6, 0], [0.5, ridge + 2, 0]], 0.05, { paint: '#3a7a3c', snow: 0 }, 4);
  if (!b.simple) {
    const sprinkles = ['#ff4b6b', '#ffd34d', '#58d6a0', '#5aa8ff', '#ffffff'];
    for (let i = 0; i < 46; i++) {
      const [radius, thick, y] = layers[i % 3]!;
      const angle = i * 2.4;
      const lift = 0.5 + (i % 4) * 0.22;
      const out = radius * 0.78 + Math.cos(lift) * thick;
      b.box(0.3, 0.1, 0.1, { paint: sprinkles[i % 5]!, at: [Math.cos(angle) * out, y + Math.sin(lift) * thick, Math.sin(angle) * out], turn: [0, angle * 3, 0.5], glow: 0.4 });
    }
    const round = Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * 3.3, walls - 0.15, Math.sin((i / 12) * Math.PI * 2) * 3.3] as const);
    b.lights(round, 24, FAIRY, 0.1);
  }
  for (const end of [1, -1]) {
    door(b, c, end * 2.62, end);
    for (const side of [-1, 1]) windowAt(b, c, [side * 1.75, 1.75, end * 2.08], end > 0 ? side * 0.7 : Math.PI - side * 0.7, 0.75, 0.95);
  }
  for (const side of [-1, 1]) windowAt(b, c, [side * 2.72, 1.75, 0], (side * Math.PI) / 2, 0.85, 1);
};

const elfhouse = (b: Builder, c: Colors): void => {
  const { walls, ridge } = HOUSES.elfhouse;
  b.tube(2.75, 2.95, walls + 0.8, { paint: c.wall, at: [0, (walls - 0.8) / 2, 0], snow: 0 }, 18);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + 0.35;
    b.box(0.24, walls, 0.2, { paint: c.trim, at: [Math.sin(angle) * 2.86, walls / 2, Math.cos(angle) * 2.86], turn: [0, angle, 0], snow: 0 });
  }
  // Rings that get smaller and lean over: a hat with a bobble.
  const rings = b.simple ? 6 : 11;
  const pale = new THREE.Color(c.roof).lerp(new THREE.Color('#ffffff'), 0.25);
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const radius = 3.7 * (1 - t) ** 0.8 + 0.22;
    b.tube(radius * 0.86, radius, (ridge - walls) / rings + 0.3, {
      paint: i % 2 ? c.roof : pale, at: [-(t ** 2.4) * 1.5, walls + 0.05 + t * (ridge - walls + 0.4), 0], turn: [0, 0, t * t * 0.75], snow: 0.35,
    }, 20);
  }
  b.ball(0.55, { paint: ['#dfe6ff', '#ffffff'], at: [-1.95, ridge + 0.45, 0], glow: 0.15 }, 12);
  b.ring(3.5, 0.42, { paint: SNOW, at: [0, walls - 0.05, 0], turn: [Math.PI / 2, 0, 0] }, 26);
  b.lights(Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * 3.75, walls - 0.35, Math.sin((i / 12) * Math.PI * 2) * 3.75] as const), 24, FAIRY, 0.1);
  for (const end of [1, -1]) {
    door(b, c, end * 2.8, end);
    for (const side of [-1, 1]) windowAt(b, c, [side * 1.85, 1.6, end * 2.2], end > 0 ? side * 0.7 : Math.PI - side * 0.7, 0.8, 0.95);
  }
  for (const side of [-1, 1]) windowAt(b, c, [side * 2.88, 1.6, 0], (side * Math.PI) / 2, 0.85, 1);
};

const giftbox = (b: Builder, c: Colors): void => {
  const { width: w, depth: d, walls } = HOUSES.giftbox;
  b.box(w, walls + 0.8, d, { paint: c.wall, at: [0, (walls - 0.8) / 2, 0], snow: 0 });
  b.box(w + 0.5, 1.1, d + 0.5, { paint: c.wall, at: [0, walls + 0.1, 0], snow: 0.9 });
  // Ribbons over the lid and down the walls.
  b.box(1.1, 1.2, d + 0.62, { paint: c.roof, at: [-0.6, walls + 0.12, 0], snow: 0, glow: 0.12 });
  b.box(w + 0.62, 1.2, 1.1, { paint: c.roof, at: [0, walls + 0.12, -0.7], snow: 0, glow: 0.12 });
  for (const side of [-1, 1]) {
    b.box(0.12, walls, 1.1, { paint: c.roof, at: [side * (w / 2 + 0.04), walls / 2, -0.7], snow: 0, glow: 0.12 });
    b.add(new THREE.TorusGeometry(0.85, 0.3, b.simple ? 4 : 8, 18), { paint: c.roof, at: [-0.6 + side * 0.95, walls + 1.4, -0.7], turn: [0, 0.3 * side, 0], scale: [1.15, 0.85, 1], snow: 0.3, glow: 0.12 });
  }
  b.ball(0.5, { paint: c.roof, at: [-0.6, walls + 1.05, -0.7], snow: 0.3, glow: 0.12 }, 10);
  for (const end of [1, -1]) {
    const turn = end > 0 ? 0 : Math.PI;
    const z = (end * d) / 2;
    door(b, c, z, end);
    for (const x of [-1.95, 1.95]) for (const y of [1.6, 3.9]) windowAt(b, c, [x, y, z], turn, 0.85, 1);
    windowAt(b, c, [0, 3.9, z], turn, 0.85, 1);
    b.lights([[-w / 2 - 0.3, walls - 0.55, z + end * 0.3], [w / 2 + 0.3, walls - 0.55, z + end * 0.3]], 12, FAIRY, 0.11, 0.2);
  }
  for (const side of [-1, 1]) for (const y of [1.6, 3.9]) windowAt(b, c, [(side * w) / 2, y, 1.4], (side * Math.PI) / 2, 0.85, 1);
};

export const houseLooks = (kind: HouseKind): number => LOOKS[kind].length;

export const buildHouse = (kind: HouseKind, look: number, simple = false): Model => {
  const colors = LOOKS[kind][look % LOOKS[kind].length]!;
  const { walls, depth } = HOUSES[kind];
  const b = new Builder(simple);
  if (kind === 'highrise') highrise(b, colors);
  else if (kind === 'cupcake') cupcake(b, colors);
  else if (kind === 'elfhouse') elfhouse(b, colors);
  else if (kind === 'giftbox') giftbox(b, colors);
  else cottageLike(b, kind, colors);
  if (kind === 'cabin' || kind === 'lodge') logs(b, kind, colors);
  if (kind === 'gingerbread') icing(b, kind);
  chimney(b, kind, kind === 'highrise' ? HOUSES.highrise.ridge - 0.3 : walls + 0.4);
  b.halo([0, 1.7, depth / 2 + 0.8], '#ffab4a', 5);
  b.halo([0, 1.7, -depth / 2 - 0.8], '#ffab4a', 5);
  return b.build();
};
