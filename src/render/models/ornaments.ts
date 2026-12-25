import * as THREE from 'three';
import { Builder } from '../builder';
import { star } from './props';

const GOLD = '#ffd34d';

/** Pieces for the tree, about two metres wide, with their middle at zero and their front to the player. */
const MAKERS: Record<string, (b: Builder) => void> = {
  hollow: (b) => {
    b.box(1.5, 1.1, 1, { paint: ['#a8532c', '#d27a42'], at: [0, -0.35, 0], glow: 0.15 });
    for (const side of [-1, 1]) b.box(1.25, 0.2, 1.3, { paint: '#ffffff', at: [side * 0.45, 0.5, 0], turn: [0, 0, side * -0.75], glow: 0.35 });
    b.box(0.34, 0.6, 0.1, { paint: '#fff2c4', at: [0, -0.58, 0.5], glow: 1 });
    for (const side of [-1, 1]) b.box(0.3, 0.3, 0.1, { paint: '#ffd34d', at: [side * 0.48, -0.2, 0.5], glow: 1.4 });
  },
  pines: (b) => {
    // Rows of scales, widest a little above the middle.
    [0.5, 0.74, 0.8, 0.7, 0.52, 0.3].forEach((wide, i) => b.tube(wide * 0.62, wide, 0.4, { paint: i % 2 ? '#8a5430' : '#c08048', at: [0, 0.8 - i * 0.33, 0], glow: 0.16 }, 9));
    b.ball(0.24, { paint: '#e2304a', at: [0.2, 1.1, 0.3], glow: 0.5 }, 8);
    for (const side of [-1, 1]) b.ball(0.5, { paint: '#58c07c', at: [side * 0.55, 1.05, 0], turn: [0, 0, side * 0.5], scale: [1, 0.35, 0.5], glow: 0.2 }, 8);
  },
  harbour: (b) => {
    b.ball(0.95, { paint: ['#e2304a', '#ff7a6a'], at: [0, 0.35, 0], scale: [1, 1.08, 1], glow: 0.35 }, 14);
    for (const side of [-1, 0, 1]) b.ball(0.96, { paint: '#fff6ec', at: [side * 0.02, 0.35, 0.02], turn: [0, side * 0.9, 0], scale: [0.18, 1.09, 1.01], glow: 0.35 }, 14);
    b.box(0.5, 0.4, 0.5, { paint: '#b8763f', at: [0, -1.15, 0], glow: 0.1 });
    for (const side of [-1, 1]) b.tube(0.03, 0.03, 0.5, { paint: '#fff6ec', at: [side * 0.24, -0.8, 0.15], glow: 0.2 }, 4);
  },
  peaks: (b) => {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      b.box(0.16, 1.15, 0.16, { paint: '#c9f4ff', at: [Math.sin(angle) * 0.55, Math.cos(angle) * 0.55, 0], turn: [0, 0, -angle], glow: 0.75 });
      for (const side of [-1, 1]) b.box(0.12, 0.45, 0.12, { paint: '#8fdcff', at: [Math.sin(angle + side * 0.2) * 0.85, Math.cos(angle + side * 0.2) * 0.85, 0], turn: [0, 0, -angle - side * 0.8], glow: 0.75 });
    }
    b.add(new THREE.OctahedronGeometry(0.34, 0), { paint: '#ffffff', at: [0, 0, 0.1], glow: 1 });
  },
  city: (b) => {
    b.tube(0.55, 0.7, 1.3, { paint: ['#ffb13c', '#ffe9a0'], glow: 1.2 }, 6);
    b.tube(0.1, 0.85, 0.45, { paint: '#3a2a5c', at: [0, 0.88, 0], glow: 0.1 }, 6);
    b.tube(0.8, 0.7, 0.2, { paint: '#3a2a5c', at: [0, -0.75, 0], glow: 0.1 }, 6);
    for (let i = 0; i < 6; i++) b.box(0.09, 1.35, 0.09, { paint: '#3a2a5c', at: [Math.sin((i / 6) * Math.PI * 2) * 0.66, 0, Math.cos((i / 6) * Math.PI * 2) * 0.66], glow: 0.05 });
  },
  blizzard: (b) => {
    const heart = new THREE.Shape();
    heart.moveTo(0, -1);
    heart.bezierCurveTo(-1.9, 0.3, -0.85, 1.5, 0, 0.6);
    heart.bezierCurveTo(0.85, 1.5, 1.9, 0.3, 0, -1);
    const shape = new THREE.ExtrudeGeometry(heart, { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.16, bevelSegments: 2, curveSegments: 8 });
    shape.translate(0, 0, -0.15);
    b.add(shape, { paint: ['#ff2f55', '#ff7a94'], glow: 0.9 });
  },
  candy: (b) => {
    b.tube(0.9, 0.9, 0.34, { paint: '#ff5fa8', at: [0, 0.35, 0], turn: [Math.PI / 2, 0, 0], glow: 0.45 }, 20);
    b.ring(0.62, 0.11, { paint: '#ffffff', at: [0, 0.35, 0.17], glow: 0.6 }, 20);
    b.ring(0.28, 0.1, { paint: '#ffffff', at: [0, 0.35, 0.17], glow: 0.6 }, 14);
    b.tube(0.08, 0.08, 1.2, { paint: '#ffffff', at: [0, -1.05, 0], glow: 0.4 }, 6);
  },
  clouds: (b) => {
    b.ball(0.68, { paint: ['#ffb13c', '#ffe27a'], glow: 1.1 }, 14);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      b.add(new THREE.ConeGeometry(0.17, 0.5, 4), { paint: '#ffc94d', at: [Math.sin(angle) * 0.98, Math.cos(angle) * 0.98, 0], turn: [0, 0, -angle], glow: 1.1 });
    }
  },
  pole: (b) => {
    b.tube(0.85, 0.85, 0.95, { paint: '#d8283f', glow: 0.35 }, 16);
    for (const side of [-1, 1]) b.tube(0.95, 0.95, 0.2, { paint: GOLD, at: [0, side * 0.5, 0], glow: 0.5 }, 16);
    b.tube(0.82, 0.82, 0.06, { paint: '#fff6ec', at: [0, 0.62, 0], glow: 0.4 }, 16);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      b.box(0.07, 0.95, 0.07, { paint: '#fff6ec', at: [Math.sin(angle) * 0.86, 0, Math.cos(angle) * 0.86], turn: [0, angle, i % 2 ? 0.45 : -0.45], glow: 0.4 });
    }
    for (const side of [-1, 1]) b.tube(0.06, 0.06, 1.5, { paint: '#e8b878', at: [side * 0.3, 0.95, 0.2], turn: [0.4, 0, side * 1], glow: 0.2 }, 5);
  },
  newyear: (b) => {
    b.tube(1, 1, 0.3, { paint: GOLD, turn: [Math.PI / 2, 0, 0], glow: 0.5 }, 22);
    b.tube(0.82, 0.82, 0.34, { paint: '#fff8e0', turn: [Math.PI / 2, 0, 0], glow: 0.8 }, 22);
    b.box(0.13, 0.5, 0.1, { paint: '#2a1a3c', at: [0, 0.22, 0.2], glow: 0.001 });
    b.box(0.09, 0.68, 0.1, { paint: '#c01d38', at: [0, 0.32, 0.24], glow: 0.001 });
    b.ball(0.1, { paint: '#2a1a3c', at: [0, 0, 0.22], glow: 0.001 }, 6);
  },
};

/** One piece for the tree with its loop, and a golden ring with small stars for a crown. */
export const buildOrnament = (id: string, golden: boolean): THREE.BufferGeometry => {
  const b = new Builder();
  MAKERS[id]!(b);
  b.ring(0.2, 0.06, { paint: GOLD, at: [0, 1.5, 0], glow: 0.5 }, 10);
  if (golden) {
    b.ring(1.65, 0.13, { paint: GOLD, at: [0, 0, -0.1], glow: 0.5 }, 30);
    for (let i = 0; i < 5; i++) {
      const angle = ((i - 2) / 5) * Math.PI * 1.1;
      star(b, [Math.sin(angle) * 1.68, Math.cos(angle) * 1.68, 0.1], i === 2 ? 0.55 : 0.36, '#fff0a8', 0.9);
    }
  }
  return b.build().geometry;
};
