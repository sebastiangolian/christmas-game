export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

export const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Moves towards a target at a rate that does not depend on the frame length. */
export const damp = (from: number, to: number, rate: number, dt: number): number =>
  lerp(from, to, 1 - Math.exp(-rate * dt));

/** Moves towards a target by at most `step`. */
export const approach = (from: number, to: number, step: number): number =>
  from < to ? Math.min(to, from + step) : Math.max(to, from - step);

/** Smooth 1D value noise in the range -1..1. */
export const noise1 = (x: number, seed = 0): number => {
  const cell = Math.floor(x);
  const value = (n: number): number => {
    const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const t = x - cell;
  return lerp(value(cell), value(cell + 1), t * t * (3 - 2 * t));
};
