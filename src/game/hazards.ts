import type { Hazard } from './course';

/** Part of a hazard that can be hit: a ball, or a round post from the ground up. */
export type Shape =
  | { type: 'ball'; x: number; y: number; s: number; r: number }
  | { type: 'post'; x: number; s: number; height: number; bottom: number; top: number };

export const ARCH = { halfGap: 7.5, post: 1.7, lintel: 20.5 };

/** Where a hazard is at a moment. The renderer uses the same position. */
export const hazardPosition = (hazard: Hazard, time: number): { x: number; y: number } => {
  switch (hazard.kind) {
    case 'cloud':
      return { x: hazard.x + Math.sin(time * 0.8 + hazard.phase) * 1.6, y: hazard.y + Math.sin(time * 1.3 + hazard.phase) * 0.5 };
    case 'balloon':
      return { x: hazard.x + Math.sin(time * 0.4 + hazard.phase) * 1.2, y: hazard.y + Math.sin(time * 0.6 + hazard.phase) * 1.4 };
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
    case 'snowman':
      return []; // Too low to hit. Its snowballs are the danger.
  }
};

/** Distance from a point to the surface of a shape; negative inside. */
export const distanceTo = (shape: Shape, x: number, y: number, s: number): number => {
  if (shape.type === 'ball') return Math.hypot(x - shape.x, y - shape.y, s - shape.s) - shape.r;
  const flat = Math.hypot(x - shape.x, s - shape.s);
  if (y > shape.height) return Math.hypot(flat, y - shape.height) - shape.top;
  return flat - (shape.bottom + (shape.top - shape.bottom) * (y / shape.height));
};
