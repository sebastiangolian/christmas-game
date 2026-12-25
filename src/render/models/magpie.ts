import * as THREE from 'three';
import { Builder } from '../builder';
import { present } from './props';

const BLUE: [string, string] = ['#10204a', '#1d3f86'];
const WHITE = '#f7f4ff';

/** She flies along -z, away from the player, with a sack of stolen presents and the hat of an elf. */
export const buildMagpie = (): THREE.BufferGeometry => {
  const b = new Builder();
  b.ball(0.72, { paint: [WHITE, '#141d42'], at: [0, 0, 0], scale: [0.95, 0.85, 1.6], snow: 0, glow: 0.12 }, 14);
  b.ball(0.45, { paint: '#121a3c', at: [0, 0.42, -1.2], snow: 0, glow: 0.05 }, 12);
  b.add(new THREE.ConeGeometry(0.15, 0.6, 8), { paint: '#ffb13c', at: [0, 0.34, -1.8], turn: [-Math.PI / 2, 0, 0], snow: 0, glow: 0.3 });
  for (const side of [-1, 1]) {
    b.ball(0.1, { paint: '#ffffff', at: [side * 0.32, 0.55, -1.42], snow: 0, glow: 0.8 }, 7);
    b.ball(0.055, { paint: '#101020', at: [side * 0.37, 0.56, -1.49], snow: 0 }, 6);
    // Feathers of the long tail, fanned out; they shine blue and green.
    for (const [spread, long, color] of [[0.05, 2.3, '#1f5fa8'], [0.17, 1.95, '#2a8f9c'], [0.3, 1.55, '#1d3f86']] as const) {
      b.ball(0.2, { paint: [color, '#0f1a40'], at: [side * (0.1 + Math.sin(spread) * long * 0.5), 0.1, 0.95 + long * 0.5], turn: [0.06, side * spread, 0], scale: [0.9, 0.22, long * 2.6], snow: 0, glow: 0.25 }, 8);
    }
    b.tube(0.05, 0.05, 0.7, { paint: '#3b2a2a', at: [side * 0.2, -0.75, 0.15], snow: 0 }, 5);
  }
  // The hat.
  b.ring(0.33, 0.12, { paint: '#ffffff', at: [0, 0.8, -1.15], turn: [Math.PI / 2 - 0.25, 0, 0], snow: 0, glow: 0.3 }, 14);
  b.add(new THREE.ConeGeometry(0.34, 0.75, 12), { paint: '#e2304a', at: [0, 1.13, -1.05], turn: [0.3, 0, 0], snow: 0, glow: 0.25 });
  b.ball(0.14, { paint: '#ffffff', at: [0, 1.5, -0.9], snow: 0, glow: 0.5 }, 8);
  // The sack, too full to stay closed.
  b.ball(0.85, { paint: ['#6e3a1e', '#c98a4a'], at: [0, -1.75, 0.1], scale: [1, 0.95, 1], snow: 0, glow: 0.08 }, 12);
  b.ring(0.42, 0.12, { paint: '#ffd45c', at: [0, -1.12, 0.1], turn: [Math.PI / 2, 0, 0], snow: 0, glow: 0.4 }, 12);
  present(b, [-0.3, -1.25, 0.35], 0.5, '#2f9f62', '#fff6ec', 0.4);
  present(b, [0.3, -1.2, 0.2], 0.45, '#3f7fe8', '#ffd34d', 1);
  return b.build().geometry;
};

/** A wing that reaches to the right; the joint is the origin. */
export const buildMagpieWing = (): THREE.BufferGeometry => {
  const b = new Builder();
  b.ball(0.6, { paint: BLUE, at: [1, 0, 0.05], scale: [2.1, 0.16, 0.95], snow: 0, glow: 0.22 }, 12);
  for (let i = 0; i < 5; i++) b.ball(0.32, { paint: i < 3 ? ['#dfe6ff', '#ffffff'] : BLUE, at: [1.2 + i * 0.3, 0, 0.35 - i * 0.05], turn: [0, -0.5 + i * 0.12, 0], scale: [0.75, 0.14, 2], snow: 0, glow: 0.18 }, 8);
  return b.build().geometry;
};

/** A dropped present on its parachute, in green and gold: red and white balloons are dangerous. The middle of the present is the origin. */
export const buildLoot = (): THREE.BufferGeometry => {
  const b = new Builder();
  present(b, [0, -0.6, 0], 1.25, '#ff5fa8', '#fff3b0');
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    b.pipe([[Math.cos(angle) * 0.2, 0.75, Math.sin(angle) * 0.2], [Math.cos(angle) * 1.25, 2.25, Math.sin(angle) * 1.25]], 0.025, { paint: '#fff6ec', snow: 0, glow: 0.3 }, 1);
    // Panels of the parachute, like an umbrella.
    b.add(new THREE.SphereGeometry(1.35, 4, 5, angle, Math.PI / 4, 0, Math.PI / 2), { paint: i % 2 ? '#fff3b0' : '#1f9a6a', at: [0, 2.2, 0], scale: [1, 0.75, 1], snow: 0, glow: 0.35 });
  }
  b.ball(0.1, { paint: '#ffd45c', at: [0, 3.24, 0], glow: 1.5 }, 6);
  return b.build().geometry;
};
