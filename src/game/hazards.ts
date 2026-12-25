import { smoothstep } from '../core/math';
import type { Hazard } from './course';

/** Part of a hazard that can be hit: a ball, or a round post from the ground up. */
export type Shape =
  | { type: 'ball'; x: number; y: number; s: number; r: number }
  | { type: 'post'; x: number; s: number; height: number; bottom: number; top: number }
  /** From one edge of the way to the other, between two heights. */
  | { type: 'curtain'; s: number; low: number; high: number; r: number };

/** Curtains of lanterns and banks of cloud: where the edge of a high one and of a low one is. The way through is on the other side of it. */
export const CURTAIN = { high: 16.6, low: 15.4, top: 27, r: 0.35 };

const CURTAINS: ReadonlySet<Hazard['kind']> = new Set(['lanternsHigh', 'lanternsLow', 'bankHigh', 'bankLow']);

export const isCurtain = ({ kind }: Pick<Hazard, 'kind'>): boolean => CURTAINS.has(kind);

/** What a small child flies straight through: it asks for a turn or for another height. */
export const isForBigOnes = (hazard: Pick<Hazard, 'kind' | 'blocks'>): boolean => hazard.blocks === true || isCurtain(hazard);

/** A geyser of hot chocolate: seconds from one burst to the next, and how high it gets. */
export const GEYSER = { period: 3.6, height: 22 };

/** Height of the chocolate right now. It comes up fast, stands for a moment and falls back. */
export const geyserHeight = ({ phase }: Pick<Hazard, 'phase'>, time: number): number => {
  const t = (((time / GEYSER.period + phase / (Math.PI * 2)) % 1) + 1) % 1;
  return GEYSER.height * smoothstep(0, 0.14, t) * (1 - smoothstep(0.42, 0.6, t));
};

/** A jack-in-the-box: seconds from one jump to the next, and how high he gets. */
export const JACK = { period: 4, height: 17 };

/** Height of his head above the box right now. He jumps up, swings and is pulled back in. */
export const jackHeight = ({ phase }: Pick<Hazard, 'phase'>, time: number): number => {
  const t = (((time / JACK.period + phase / (Math.PI * 2)) % 1) + 1) % 1;
  const swing = t > 0.1 && t < 0.5 ? Math.sin((t - 0.1) * 42) * Math.exp(-(t - 0.1) * 12) * 2.2 : 0;
  return JACK.height * smoothstep(0, 0.1, t) * (1 - smoothstep(0.5, 0.72, t)) + swing;
};

/** Toy planes fly in circles: radius and speed. */
export const PLANE = { radius: 4.2, pace: 1.5 };

/** Where a toy plane is, and the angle of its way. */
export const planeAt = (hazard: Hazard, time: number): { x: number; y: number; s: number; angle: number } => {
  const angle = time * PLANE.pace + hazard.phase;
  return { x: hazard.x + Math.cos(angle) * PLANE.radius, y: hazard.y + Math.sin(angle * 0.5) * 1.2, s: hazard.s + Math.sin(angle) * PLANE.radius, angle };
};

/** A rocket in front of a house: seconds from one start to the next, and how high it gets. */
export const ROCKET = { period: 3.6, height: 27 };

/** `warn` grows from 0 to 1 while the fuse burns. Then the rocket climbs to `height` and leaves a column of sparks that fades. */
export const rocketAt = ({ phase }: Pick<Hazard, 'phase'>, time: number): { warn: number; height: number; fading: number; cycle: number } => {
  const turns = time / ROCKET.period + phase / (Math.PI * 2);
  const cycle = Math.floor(turns);
  const t = turns - cycle;
  return { warn: t < 0.62 ? smoothstep(0.24, 0.62, t) : 0, height: ROCKET.height * smoothstep(0.6, 0.76, t), fading: smoothstep(0.8, 0.94, t), cycle };
};

/** The phase with which a rocket is at a moment of its cycle, 0 to 1, at a time of the flight. */
export const rocketPhase = (time: number, moment: number): number => (moment - time / ROCKET.period) * Math.PI * 2;

/** Lightning under a thundercloud: seconds from one flash to the next. */
export const THUNDER_PERIOD = 3.2;

/** `warn` grows from 0 to 1 before the flash; `strike` is true while the lightning is there. */
export const thunderAt = ({ phase }: Pick<Hazard, 'phase'>, time: number): { warn: number; strike: boolean } => {
  const t = (((time / THUNDER_PERIOD + phase / (Math.PI * 2)) % 1) + 1) % 1;
  return { warn: t < 0.68 ? smoothstep(0.36, 0.68, t) : 0, strike: t >= 0.68 && t < 0.88 };
};

/** A flock flies to and fro: how far to each side, and how fast. */
const GEESE = { reach: 4, pace: 0.8 };

/** Places of the geese in their flock, up and back. It stands upright, so it reads as a flock from behind. */
const FLOCK = [[0, 0], [-1, 0.5], [1, 0.5], [-2, 1], [2, 1]] as const;

/** How far a flock flies to each side, and where every goose is. `turn` is the way it flies, -1 to 1. */
export const geeseAt = (hazard: Hazard, time: number): { turn: number; birds: { x: number; y: number; s: number }[] } => {
  const turn = Math.cos(time * GEESE.pace + hazard.phase);
  const { x } = hazardPosition(hazard, time);
  return {
    turn,
    birds: FLOCK.map(([aside, back]) => ({ x: x - back * 1.9 * Math.sign(turn) * Math.min(1, Math.abs(turn) * 3), y: hazard.y + aside * 1.5 + Math.sin(time * 2 + aside) * 0.25, s: hazard.s - back })),
  };
};

export const ARCH = { halfGap: 7.5, post: 1.7, lintel: 20.5 };

/** Where a hazard is at a moment. The renderer uses the same position. */
export const hazardPosition = (hazard: Hazard, time: number): { x: number; y: number } => {
  switch (hazard.kind) {
    case 'cloud':
    case 'thunder':
      return { x: hazard.x + Math.sin(time * 0.8 + hazard.phase) * 1.6, y: hazard.y + Math.sin(time * 1.3 + hazard.phase) * 0.5 };
    case 'balloon':
      return { x: hazard.x + Math.sin(time * 0.4 + hazard.phase) * 1.2, y: hazard.y + Math.sin(time * 0.6 + hazard.phase) * 1.4 };
    case 'geese':
      return { x: hazard.x + Math.sin(time * GEESE.pace + hazard.phase) * GEESE.reach, y: hazard.y };
    default:
      return { x: hazard.x, y: hazard.y };
  }
};

export const hazardShapes = (hazard: Hazard, time: number): Shape[] => {
  const { x, y } = hazardPosition(hazard, time);
  const { s } = hazard;
  switch (hazard.kind) {
    case 'cloud':
      return [{ type: 'ball', x, y, s, r: 2.3 }];
    case 'balloon':
      return [
        { type: 'ball', x, y, s, r: 2.7 },
        { type: 'ball', x, y: y - 4.2, s, r: 0.9 },
      ];
    case 'pine':
      return [{ type: 'post', x, s, height: y, bottom: 2.9, top: 0.2 }];
    case 'tower':
      return [{ type: 'post', x, s, height: y, bottom: 2.1, top: 1.2 }];
    case 'arch':
      return [
        { type: 'post', x: x - ARCH.halfGap, s, height: 40, bottom: ARCH.post, top: ARCH.post },
        { type: 'post', x: x + ARCH.halfGap, s, height: 40, bottom: ARCH.post, top: ARCH.post },
      ];
    case 'lollipop':
      return [
        { type: 'ball', x, y, s, r: 2.5 },
        { type: 'post', x, s, height: y, bottom: 0.4, top: 0.4 },
      ];
    case 'geyser': {
      const height = geyserHeight(hazard, time);
      return height < 1 ? [] : [{ type: 'post', x, s, height, bottom: 1.5, top: 1.3 }];
    }
    case 'rocket': {
      const { height, fading } = rocketAt(hazard, time);
      return height < 1 || fading > 0.4 ? [] : [{ type: 'post', x, s, height, bottom: 1, top: 1 }];
    }
    case 'jack': {
      const height = jackHeight(hazard, time);
      return height < 1
        ? []
        : [
            { type: 'ball', x, y: height + 2.2, s, r: 1.7 },
            { type: 'post', x, s, height: height + 1, bottom: 0.9, top: 0.9 },
          ];
    }
    case 'plane': {
      const { angle: _, ...at } = planeAt(hazard, time);
      return [{ type: 'ball', ...at, r: 1.9 }];
    }
    case 'thunder':
      return [
        { type: 'ball', x, y, s, r: 2.3 },
        ...(thunderAt(hazard, time).strike ? [{ type: 'post' as const, x, s, height: y, bottom: 0.8, top: 0.8 }] : []),
      ];
    case 'geese':
      return geeseAt(hazard, time).birds.map((bird) => ({ type: 'ball', ...bird, r: 0.95 }));
    case 'lanternsHigh':
    case 'bankHigh':
      return [{ type: 'curtain', s, low: CURTAIN.high, high: CURTAIN.top, r: CURTAIN.r }];
    case 'lanternsLow':
    case 'bankLow':
      return [{ type: 'curtain', s, low: 0, high: CURTAIN.low, r: CURTAIN.r }];
    case 'snowman':
      return []; // Too low to hit. Its snowballs are the danger.
  }
};

/** Distance from a point to the surface of a shape; negative inside. */
export const distanceTo = (shape: Shape, x: number, y: number, s: number): number => {
  if (shape.type === 'ball') return Math.hypot(x - shape.x, y - shape.y, s - shape.s) - shape.r;
  if (shape.type === 'curtain') return Math.hypot(Math.max(shape.low - y, 0, y - shape.high), s - shape.s) - shape.r;
  const flat = Math.hypot(x - shape.x, s - shape.s);
  if (y > shape.height) return Math.hypot(flat, y - shape.height) - shape.top;
  return flat - (shape.bottom + (shape.top - shape.bottom) * (y / shape.height));
};
