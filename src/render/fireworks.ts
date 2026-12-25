import * as THREE from 'three';
import type { Sparks } from './points';

export interface Firework {
  x: number;
  y: number;
  z: number;
  /** Speed of the sparks, metres per second. */
  force?: number;
  size?: number;
  sparks?: number;
  /** Speed of the sleigh, for a firework that stays in view. */
  carry?: number;
}

/** One rocket opens: a ball of sparks, or a star with long and short rays. */
export const firework = (into: Sparks, { x, y, z, force = 13, size = 1.5, sparks = 80, carry = 0 }: Firework): void => {
  const hue = Math.random();
  const color = new THREE.Color().setHSL(hue, 0.95, 0.62);
  const fade = new THREE.Color().setHSL((hue + 0.12) % 1, 0.95, 0.5);
  const round = Math.random() < 0.6;
  for (let i = 0; i < sparks; i++) {
    const up = 1 - (2 * (i + 0.5)) / sparks;
    const angle = i * 2.39996;
    const push = round ? force : force * (0.54 + (i % 3) * 0.385);
    const flat = Math.sqrt(1 - up * up);
    into.add({
      x, y, z, vx: Math.cos(angle) * flat * push, vy: up * push, vz: Math.sin(angle) * flat * push - carry,
      life: 1.3 + Math.random() * 0.7, size, grow: 0.3, color, fade, strength: 1.6, gravity: 4.5, drag: 1.1,
    });
  }
};
