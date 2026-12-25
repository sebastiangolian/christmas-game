import * as THREE from 'three';
import type { SleighLook } from '../../game/sleighs';
import type { Team } from '../../game/teams';
import { Builder } from '../builder';
import { present } from './props';

const FUR = '#fff8ee';

/** Points forward along -z, like the camera looks. The middle of the seat is the origin. */
/** Ornaments on both doors, so every sleigh can be told apart without its colour. */
const ornaments = (b: Builder, look: SleighLook, side: number): void => {
  const x = side * 1.07;
  const gold = { paint: look.trim, snow: 0, glow: 0.45 };
  switch (look.pattern) {
    case 'star':
      b.ring(0.24, 0.05, { ...gold, at: [x, 0.12, 0.1], turn: [0, Math.PI / 2, 0] }, 12);
      b.ball(0.12, { ...gold, at: [x, 0.12, 0.1] }, 8);
      break;
    case 'holly':
      for (const [z, turn] of [[-0.25, 0.6], [0.25, -0.6]] as const) b.ball(0.24, { paint: ['#0f5a30', '#52c47a'], at: [x, 0.16, z], turn: [turn, 0, 0], scale: [0.25, 0.5, 1.2], snow: 0 }, 8);
      for (const [y, z] of [[0.05, 0], [0.2, 0.1], [0.2, -0.1]] as const) b.ball(0.1, { paint: '#ff3b4b', at: [x + side * 0.04, y, z], glow: 0.6, snow: 0 }, 8);
      break;
    case 'moons':
      b.ring(0.27, 0.06, { ...gold, at: [x, 0.15, -0.1], turn: [0.9, Math.PI / 2, 0] }, 14, Math.PI * 1.25);
      for (const [y, z] of [[0.35, 0.75], [0, 0.65], [0.1, -0.85], [-0.1, -0.6]] as const) b.ball(0.07, { ...gold, at: [x, y, z], glow: 1.4 }, 6);
      break;
    case 'icing':
      for (let i = 0; i < 9; i++) b.ball(0.13, { paint: '#fff8f0', at: [x, -0.18 + (i % 2) * 0.09, -1.15 + i * 0.28], scale: [0.5, 1, 1.2], snow: 0 }, 7);
      for (const [y, z, color] of [[0.25, 0.7, '#ff5a7a'], [0.2, 0.1, '#6ed6a0'], [0.2, -0.5, '#ffd34d']] as const) b.ball(0.14, { paint: color, at: [x, y, z], scale: [0.6, 1, 1], snow: 0 }, 9);
      break;
    case 'stripes':
      for (let i = 0; i < 6; i++) b.box(0.05, 0.75, 0.15, { paint: '#e2304a', glow: 0.3, at: [x - side * 0.03, 0.1, -1 + i * 0.42], turn: [0.55, 0, 0], snow: 0 });
      break;
    case 'crystals':
      for (let i = 0; i < 5; i++) b.add(new THREE.OctahedronGeometry(0.2 + (i % 2) * 0.09, 0), { paint: ['#6fc4ff', '#ffffff'], at: [x, 0.1 + (i % 2) * 0.14, -0.95 + i * 0.45], scale: [0.5, 1.6, 0.8], glow: 0.6, snow: 0 });
      break;
    case 'waves':
      for (const [y, color] of [[-0.12, '#ff7ad9'], [0.08, '#9fffe0'], [0.28, '#b48aff']] as const) {
        b.pipe(Array.from({ length: 7 }, (_, i) => [x, y + Math.sin(i * 1.5) * 0.09, -1.1 + i * 0.36] as const), 0.045, { paint: color, glow: 1.3, snow: 0 }, 18);
      }
      break;
    case 'wreath':
      b.ring(0.3, 0.12, { paint: ['#1f6a3c', '#4fc07a'], at: [x, 0.12, 0], turn: [0, Math.PI / 2, 0], snow: 0, glow: 0.12 }, 14);
      for (let i = 0; i < 6; i++) b.ball(0.06, { paint: i % 2 ? '#ff3b4b' : '#ffd34d', at: [x + side * 0.1, 0.12 + Math.sin(i * 1.05) * 0.3, Math.cos(i * 1.05) * 0.3], glow: 1, snow: 0 }, 6);
      b.ball(0.12, { paint: '#d8323c', at: [x + side * 0.08, -0.2, 0], scale: [0.6, 0.8, 2.2], snow: 0 }, 8);
      break;
    case 'crown':
      b.box(0.06, 0.14, 0.7, { ...gold, at: [x, 0, 0.05] });
      for (const z of [-0.22, 0.05, 0.32]) {
        b.tube(0, 0.11, 0.34, { ...gold, at: [x, 0.22, z] }, 5);
        b.ball(0.07, { paint: '#ff3b5b', at: [x, 0.42, z], glow: 0.9, snow: 0 }, 7);
      }
      break;
  }
};

const body = (look: SleighLook): THREE.BufferGeometry => {
  const b = new Builder();
  // Side profile: a high back, a low door, a curled front.
  const profile = new THREE.Shape();
  profile.moveTo(1.55, 1.35);
  profile.bezierCurveTo(1.75, 0.5, 1.5, -0.15, 1.05, -0.3);
  profile.lineTo(-1.1, -0.3);
  profile.bezierCurveTo(-1.75, -0.25, -2.15, 0.2, -2.05, 0.85);
  profile.bezierCurveTo(-1.95, 1.25, -1.45, 1.2, -1.45, 0.85);
  profile.bezierCurveTo(-1.35, 0.35, -0.6, 0.3, -0.15, 0.35);
  profile.bezierCurveTo(0.5, 0.4, 0.75, 0.75, 0.95, 1.4);
  profile.bezierCurveTo(1.1, 1.65, 1.45, 1.65, 1.55, 1.35);
  const extrude = (depth: number, bevel: number): THREE.BufferGeometry => {
    const geometry = new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
    // The profile was drawn with the front at -x; turn the front to -z.
    return geometry.translate(0, 0, -depth / 2).rotateY(-Math.PI / 2);
  };
  b.add(extrude(1.7, 0.1), { paint: [look.dark, look.body], snow: 0, glow: look.glow ?? 0 });
  for (const side of [-1, 1]) {
    b.add(extrude(0.05, 0.02), { paint: look.trim, at: [side * 0.98, 0.02, 0], scale: [1, 1.03, 1.03], snow: 0, glow: 0.18 });
    b.add(extrude(0.05, 0.02), { paint: [look.dark, look.body], at: [side * 1, 0.05, 0], scale: [1, 0.86, 0.9], snow: 0, glow: look.glow ?? 0 });
    ornaments(b, look, side);
    // Runners.
    b.pipe([[side * 0.8, -0.85, 1.9], [side * 0.8, -0.95, 0.8], [side * 0.8, -0.95, -1.3], [side * 0.8, -0.75, -2.1], [side * 0.8, -0.1, -2.6], [side * 0.8, 0.2, -2.35], [side * 0.8, 0.05, -2.15]], 0.075, { paint: look.trim, snow: 0, glow: 0.2 }, 22);
    for (const z of [0.9, -0.2, -1.2]) b.pipe([[side * 0.8, -0.95, z], [side * 0.7, -0.3, z + 0.1]], 0.05, { paint: look.trim, snow: 0, glow: 0.15 }, 1);
    b.lights([[side * 1.02, 1.42, 1.25], [side * 1.02, 0.42, 0.2], [side * 1.02, 0.5, -1.3]], 9, ['#ffd34d', '#ff5a5a', '#7dff9a'], 0.06);
  }
  // Seat, sack and presents.
  b.block(1.5, 0.35, 0.9, 0.12, { paint: look.cushion, at: [0, 0.55, 0.25], snow: 0 });
  b.ball(0.86, { paint: ['#6e4429', '#a86f45'], at: [0, 0.85, 1.2], scale: [1, 0.9, 0.75], snow: 0 }, 14);
  b.ring(0.52, 0.14, { paint: '#c08a5a', at: [0, 1.42, 1.2], turn: [Math.PI / 2, 0, 0], snow: 0 }, 14);
  present(b, [-0.3, 1.36, 1.15], 0.5, '#3f9de0', '#ffffff', 0.3);
  present(b, [0.28, 1.36, 1.0], 0.44, '#e2304a', '#ffe27a', -0.4);
  present(b, [0.06, 1.34, 1.5], 0.52, '#46b06a', '#ffd34d', 0.8);
  present(b, [0, 1.76, 1.2], 0.38, '#ffd34d', '#c23fd0', 0.2);
  return b.build().geometry;
};

const santa = (coat: string): THREE.BufferGeometry => {
  const b = new Builder();
  b.ball(0.58, { paint: coat, at: [0, 1.05, 0.1], scale: [1, 1.05, 0.92], snow: 0 }, 14);
  b.ring(0.54, 0.09, { paint: '#241a1e', at: [0, 0.95, 0.1], turn: [Math.PI / 2, 0, 0], snow: 0 }, 16);
  b.box(0.22, 0.18, 0.08, { paint: '#ffcf5a', at: [0, 0.95, -0.52], snow: 0, glow: 0.4 });
  b.ring(0.36, 0.13, { paint: FUR, at: [0, 1.52, 0.08], turn: [Math.PI / 2, 0, 0], snow: 0 }, 14);
  b.ball(0.34, { paint: '#f3b992', at: [0, 1.84, 0.03], snow: 0 }, 14);
  // Beard, moustache and nose face forward; hair is what the player sees.
  b.ball(0.3, { paint: FUR, at: [0, 1.68, -0.2], scale: [1, 1.2, 0.7], snow: 0 }, 12);
  b.ball(0.08, { paint: '#e88a72', at: [0, 1.86, -0.32], snow: 0 }, 8);
  b.ball(0.34, { paint: FUR, at: [0, 1.76, 0.14], scale: [1.04, 0.85, 0.95], snow: 0 }, 12);
  b.ring(0.33, 0.1, { paint: FUR, at: [0, 2.02, 0.05], turn: [Math.PI / 2 + 0.15, 0, 0], snow: 0 }, 14);
  b.add(new THREE.ConeGeometry(0.32, 0.6, 12), { paint: coat, at: [0, 2.28, 0.12], turn: [0.35, 0, 0], snow: 0 });
  b.pipe([[0, 2.45, 0.2], [0.06, 2.58, 0.42], [0.16, 2.38, 0.66]], 0.12, { paint: coat, snow: 0 }, 6);
  b.ball(0.15, { paint: FUR, at: [0.18, 2.3, 0.72], snow: 0 }, 9);
  for (const side of [-1, 1]) {
    b.pipe([[side * 0.46, 1.36, 0.08], [side * 0.68, 1.08, -0.2], [side * 0.36, 1.05, -0.72]], 0.17, { paint: coat, snow: 0 }, 6);
    b.ring(0.15, 0.07, { paint: FUR, at: [side * 0.42, 1.05, -0.62], turn: [0, side * 0.5, 0], snow: 0 }, 10);
    b.ball(0.16, { paint: '#2f6b4f', at: [side * 0.34, 1.06, -0.8], snow: 0 }, 9);
  }
  return b.build().geometry;
};

const reindeerBody = (red: boolean): THREE.BufferGeometry => {
  const b = new Builder();
  const coat: [string, string] = ['#6e452c', '#a06a43'];
  b.ball(0.42, { paint: coat, at: [0, 0, 0.35], scale: [0.95, 1, 1.3], snow: 0 }, 12);
  b.ball(0.44, { paint: coat, at: [0, 0.03, -0.35], scale: [0.95, 1.05, 1.2], snow: 0 }, 12);
  b.ball(0.14, { paint: FUR, at: [0, 0.22, 0.95], scale: [0.8, 1.3, 0.8], snow: 0 }, 8);
  b.pipe([[0, 0.15, -0.65], [0, 0.55, -0.95], [0, 0.92, -1.1]], 0.2, { paint: coat, snow: 0 }, 6);
  b.ball(0.25, { paint: coat, at: [0, 1.05, -1.2], scale: [0.85, 0.95, 1.15], snow: 0 }, 10);
  b.ball(0.16, { paint: '#c79a72', at: [0, 0.97, -1.48], scale: [0.95, 0.85, 1.2], snow: 0 }, 9);
  b.ball(red ? 0.13 : 0.075, { paint: red ? '#ff2a2a' : '#241a1e', at: [0, 1.02, -1.68], glow: red ? 4 : 0, snow: 0 }, 9);
  for (const side of [-1, 1]) {
    b.ball(0.05, { paint: '#17131a', at: [side * 0.18, 1.12, -1.36], snow: 0 }, 6);
    b.ball(0.11, { paint: coat, at: [side * 0.3, 1.18, -1.08], scale: [1.4, 0.6, 0.7], turn: [0, 0, side * 0.4], snow: 0 }, 7);
    b.pipe([[side * 0.1, 1.24, -1.12], [side * 0.36, 1.55, -1.02], [side * 0.4, 1.95, -1.16]], 0.045, { paint: ['#b58d62', '#ecd2a8'], snow: 0 }, 6);
    b.pipe([[side * 0.3, 1.46, -1.04], [side * 0.56, 1.66, -1.2]], 0.036, { paint: '#ecd2a8', snow: 0 }, 2);
    b.pipe([[side * 0.38, 1.68, -1.06], [side * 0.62, 1.96, -0.98]], 0.036, { paint: '#ecd2a8', snow: 0 }, 2);
    // Harness bells.
    for (let i = 0; i < 3; i++) b.ball(0.06, { paint: '#ffd34d', at: [side * (0.42 - i * 0.03), 0.02 - i * 0.14, -0.52], glow: 0.7 }, 6);
  }
  b.ring(0.44, 0.06, { paint: '#d8323c', at: [0, 0.02, -0.5], snow: 0 }, 16);
  b.ring(0.43, 0.05, { paint: '#d8323c', at: [0, 0, 0.25], snow: 0 }, 16);
  return b.build().geometry;
};

const leg = (): THREE.BufferGeometry => {
  const b = new Builder();
  b.pipe([[0, 0, 0], [0, -0.32, 0.03], [0, -0.55, 0]], 0.09, { paint: ['#7d5133', '#96623d'], snow: 0 }, 4);
  b.pipe([[0, -0.5, 0], [0, -0.95, 0.05]], 0.06, { paint: ['#59361f', '#7d5133'], snow: 0 }, 2);
  b.tube(0.07, 0.09, 0.14, { paint: '#241a1e', at: [0, -1, 0.05], snow: 0 }, 7);
  return b.build().geometry;
};

const bells = (b: Builder, scarf: string): void => {
  b.ring(0.44, 0.06, { paint: scarf, at: [0, 0.02, -0.5], snow: 0 }, 16);
  b.ring(0.43, 0.05, { paint: scarf, at: [0, 0, 0.25], snow: 0 }, 16);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) b.ball(0.06, { paint: '#ffd34d', at: [side * (0.42 - i * 0.03), 0.02 - i * 0.14, -0.52], glow: 0.7 }, 6);
};

/** All animals face -z and have their heads where the reindeer has its own, so the leader's light fits everybody. */
const huskyBody = (leads: boolean): THREE.BufferGeometry => {
  const b = new Builder();
  const coat: [string, string] = ['#dfe6f2', '#5a6480'];
  const part = (radius: number, at: [number, number, number], scale: [number, number, number], paint: string | [string, string] = coat): void => {
    b.ball(radius, { paint, at, scale, snow: 0 }, 12);
  };
  part(0.4, [0, 0, 0.35], [0.9, 0.95, 1.35]);
  part(0.44, [0, 0.03, -0.35], [0.95, 1.05, 1.15]);
  part(0.34, [0, -0.05, -0.62], [0.9, 1.1, 0.8], '#f4f7ff');
  // The tail curls over the back.
  b.pipe([[0, 0.25, 0.85], [0, 0.65, 1.1], [0, 0.95, 0.85], [0, 0.85, 0.6]], 0.15, { paint: ['#5a6480', '#f4f7ff'], snow: 0, sway: 0.06 }, 8);
  part(0.3, [0, 0.5, -0.85], [0.9, 1.1, 0.95]);
  part(0.33, [0, 0.98, -1.1], [1, 0.95, 1]);
  part(0.24, [0, 0.9, -1.28], [1.05, 0.9, 0.9], '#f4f7ff');
  part(0.15, [0, 0.88, -1.52], [0.95, 0.85, 1.25], '#f4f7ff');
  b.ball(leads ? 0.12 : 0.07, { paint: leads ? '#ff2a2a' : '#17131a', at: [0, 0.94, -1.7], glow: leads ? 4 : 0, snow: 0 }, 9);
  for (const side of [-1, 1]) {
    b.ball(0.06, { paint: '#7fd4ff', at: [side * 0.15, 1.08, -1.38], glow: 0.8, snow: 0 }, 6);
    b.add(new THREE.ConeGeometry(0.13, 0.36, 4), { paint: '#4a5370', at: [side * 0.2, 1.36, -1], turn: [0, 0.6, -side * 0.15], snow: 0 });
  }
  bells(b, '#3f7fe8');
  b.box(0.16, 0.5, 0.06, { paint: '#e2304a', at: [0.16, 0.42, -0.62], turn: [0.3, 0, 0.3], snow: 0, sway: 0.08 });
  b.ring(0.3, 0.09, { paint: '#e2304a', at: [0, 0.62, -0.86], turn: [Math.PI / 2 - 0.5, 0, 0], snow: 0 }, 14);
  return b.build().geometry;
};

const RAINBOW = ['#ff5a7a', '#ffa04a', '#ffe06b', '#6fe08c', '#6fb8ff', '#b48aff'];

const unicornBody = (leads: boolean): THREE.BufferGeometry => {
  const b = new Builder();
  const coat: [string, string] = ['#e4dcf6', '#ffffff'];
  b.ball(0.43, { paint: coat, at: [0, 0, 0.35], scale: [0.95, 1, 1.3], snow: 0, glow: 0.08 }, 13);
  b.ball(0.45, { paint: coat, at: [0, 0.03, -0.35], scale: [0.95, 1.05, 1.2], snow: 0, glow: 0.08 }, 13);
  b.pipe([[0, 0.15, -0.6], [0, 0.6, -0.92], [0, 1, -1.05]], 0.22, { paint: coat, snow: 0, glow: 0.08 }, 7);
  b.ball(0.26, { paint: coat, at: [0, 1.1, -1.18], scale: [0.85, 0.95, 1.1], snow: 0, glow: 0.08 }, 11);
  b.ball(0.19, { paint: '#ffe3ee', at: [0, 0.98, -1.46], scale: [0.9, 0.85, 1.15], snow: 0 }, 10);
  b.ball(leads ? 0.12 : 0.05, { paint: leads ? '#ff2a2a' : '#c98aa8', at: [0, 1.04, -1.68], glow: leads ? 4 : 0, snow: 0 }, 8);
  b.add(new THREE.ConeGeometry(0.075, 0.75, 8), { paint: ['#ffb02e', '#fff1b0'], at: [0, 1.62, -1.38], turn: [-0.45, 0, 0], snow: 0, glow: 1.3 });
  RAINBOW.forEach((color, i) => {
    const t = i / 5;
    b.ball(0.17, { paint: color, at: [0, 1.36 - t * 0.95, -0.98 + t * 0.55], scale: [0.6, 1, 1], snow: 0, glow: 0.35, sway: 0.05 }, 8);
    b.pipe([[(i - 2.5) * 0.045, 0.2, 0.85], [(i - 2.5) * 0.08, 0.28, 1.2], [(i - 2.5) * 0.12, -0.35, 1.5]], 0.05, { paint: color, snow: 0, glow: 0.35, sway: 0.08 }, 6);
  });
  for (const side of [-1, 1]) {
    b.ball(0.05, { paint: '#3a2a5c', at: [side * 0.19, 1.16, -1.34], snow: 0 }, 6);
    b.add(new THREE.ConeGeometry(0.08, 0.26, 6), { paint: coat, at: [side * 0.17, 1.4, -1.1], turn: [0, 0, -side * 0.25], snow: 0 });
  }
  bells(b, '#ff7ab8');
  return b.build().geometry;
};

const bearBody = (leads: boolean): THREE.BufferGeometry => {
  const b = new Builder();
  const coat: [string, string] = ['#cfd9ee', '#ffffff'];
  b.ball(0.54, { paint: coat, at: [0, 0.02, 0.32], scale: [0.95, 1, 1.15], snow: 0 }, 14);
  b.ball(0.5, { paint: coat, at: [0, 0.05, -0.38], scale: [0.95, 1.02, 1.1], snow: 0 }, 14);
  b.ball(0.12, { paint: coat, at: [0, 0.2, 0.98], snow: 0 }, 8);
  b.ball(0.36, { paint: coat, at: [0, 0.55, -0.85], scale: [1, 1, 0.95], snow: 0 }, 12);
  b.ball(0.37, { paint: coat, at: [0, 0.95, -1.12], scale: [1.05, 0.92, 1], snow: 0 }, 13);
  b.ball(0.2, { paint: '#ffffff', at: [0, 0.85, -1.46], scale: [1, 0.8, 1.1], snow: 0 }, 10);
  b.ball(leads ? 0.13 : 0.085, { paint: leads ? '#ff2a2a' : '#17131a', at: [0, 0.93, -1.67], glow: leads ? 4 : 0, snow: 0 }, 9);
  for (const side of [-1, 1]) {
    b.ball(0.055, { paint: '#17131a', at: [side * 0.16, 1.05, -1.43], snow: 0 }, 6);
    b.ball(0.12, { paint: ['#cfd9ee', '#ffffff'], at: [side * 0.28, 1.25, -1.02], scale: [1, 1, 0.6], snow: 0 }, 8);
  }
  b.ring(0.36, 0.12, { paint: '#2f9f62', at: [0, 0.62, -0.88], turn: [Math.PI / 2 - 0.5, 0, 0], snow: 0 }, 14);
  b.box(0.2, 0.6, 0.07, { paint: '#2f9f62', at: [0.2, 0.4, -0.6], turn: [0.35, 0, 0.35], snow: 0, sway: 0.08 });
  bells(b, '#d8323c');
  return b.build().geometry;
};

/** Upper leg, lower leg, foot; how thick they are and how large the foot is. */
const pawedLeg = (upper: [string, string], lower: [string, string], foot: string, thick: number, paw: number): THREE.BufferGeometry => {
  const b = new Builder();
  b.pipe([[0, 0, 0], [0, -0.32, 0.03], [0, -0.55, 0]], thick, { paint: upper, snow: 0 }, 4);
  b.pipe([[0, -0.5, 0], [0, -0.92, 0.04]], thick * 0.75, { paint: lower, snow: 0 }, 2);
  b.ball(paw, { paint: foot, at: [0, -0.96, -0.02], scale: [1, 0.7, 1.25], snow: 0 }, 8);
  return b.build().geometry;
};

const ANIMALS: Record<Team['id'], { body: (leads: boolean) => THREE.BufferGeometry; leg: () => THREE.BufferGeometry }> = {
  reindeer: { body: reindeerBody, leg },
  huskies: { body: huskyBody, leg: () => pawedLeg(['#dfe6f2', '#5a6480'], ['#f4f7ff', '#dfe6f2'], '#f4f7ff', 0.1, 0.12) },
  unicorns: { body: unicornBody, leg: () => pawedLeg(['#ffffff', '#ffffff'], ['#e4dcf6', '#ffffff'], '#ffd34d', 0.095, 0.1) },
  bears: { body: bearBody, leg: () => pawedLeg(['#dde6f6', '#ffffff'], ['#cfd9ee', '#ffffff'], '#ffffff', 0.17, 0.19) },
};

/** One animal of a team and one of its legs. */
export const buildTeam = (team: Team['id']) => ({ animal: ANIMALS[team].body(false), leader: ANIMALS[team].body(true), leg: ANIMALS[team].leg() });

/** Places of the team: x and z in front of the sleigh. The last one leads with the red nose. */
/** Where the legs of an animal begin: two in front, two behind. */
export const HIPS: readonly (readonly [number, number, number])[] = [[-0.2, -0.25, -0.55], [0.2, -0.25, -0.55], [-0.2, -0.25, 0.6], [0.2, -0.25, 0.6]];
export const PLACES: readonly (readonly [x: number, z: number])[] = [[-0.75, -3.7], [0.75, -3.7], [-0.75, -5.7], [0.75, -5.7], [0, -7.6]];

export const buildSleigh = (look: SleighLook) => ({ body: body(look), santa: santa(look.coat) });

export const buildPresent = (paper: string, ribbon: string): THREE.BufferGeometry => {
  const b = new Builder();
  present(b, [0, -0.45, 0], 0.9, paper, ribbon);
  return b.build().geometry;
};
