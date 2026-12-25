import type { Hazard, Pickup, Spot, Star, Target, Wreath } from './course';
import type { Loot } from './magpie';

export interface Present {
  id: number;
  x: number;
  y: number;
  s: number;
  age: number;
  fallTime: number;
  from: { x: number; y: number; s: number };
  to: { x: number; y: number; s: number };
  target: Target | null;
  /** Which one of the presents for its chimney, from 1. */
  helping: number;
  perfect: boolean;
  fault: Fault | null;
  /** On its way to the heart of the giant. */
  forGiant: boolean;
  /** Car of the express it will fall into, and the trip it was thrown on. */
  wagon: { index: number; trip: number } | null;
  /** For a snowman beside the way. */
  snowman: Hazard | null;
  /** For the star of the tree: whether it will get there. */
  crown: boolean | null;
}

export interface Snowball {
  id: number;
  x: number;
  y: number;
  s: number;
  vx: number;
  vy: number;
  vs: number;
}

/** Where a present thrown now would land. */
export interface Aim {
  x: number;
  y: number;
  s: number;
  target: Target | null;
  perfect: boolean;
  /** The ring stands upright in front of the giant; true when the present would reach his heart. */
  giant: boolean | null;
  /** A snowman under the ring who has no present yet. */
  snowman: Hazard | null;
  /** Open car of the express under the ring. */
  wagon: number | null;
  /** The ring stands upright in front of the tree; true when the last present would reach the star. */
  crown: boolean | null;
}

/** What was wrong with a throw next to a chimney. */
export type Fault = 'early' | 'late' | 'left' | 'right';

export type FlightEvent =
  | { type: 'throw'; present: Present }
  /** `x`: where the chimney was, it may stand on an island that drifts. */
  | { type: 'delivered'; target: Target; x: number; points: number; perfect: boolean; combo: number }
  /** One more for a house where many live, the second or the last one. */
  | { type: 'feast'; target: Target; x: number; count: number; isFull: boolean; points: number }
  /** A snowman has got a present. */
  | { type: 'friend'; snowman: Hazard; points: number }
  /** Dived onto a giant jelly. */
  | { type: 'bounce'; jelly: Spot; points: number }
  /** Came down close to a dark buoy, and its lamp shines. */
  | { type: 'lit'; buoy: Spot; count: number; all: number; points: number }
  | { type: 'loaded'; points: number; count: number; x: number; y: number; s: number }
  | { type: 'express'; points: number }
  /** `free`: it has cost nothing, so nobody has to hear about it. */
  | { type: 'wasted'; x: number; y: number; s: number; fault: Fault | null; free?: boolean }
  | { type: 'passed'; target: Target }
  | { type: 'star'; star: Star; streak: number }
  | { type: 'pickup'; pickup: Pickup; healed: boolean }
  | { type: 'hit'; hearts: number; x: number; y: number; s: number }
  | { type: 'smashed'; hazard: Hazard }
  | { type: 'wreath'; wreath: Wreath; streak: number; points: number }
  | { type: 'dared'; star: Star; count: number }
  | { type: 'dare'; points: number; multiplier: number }
  | { type: 'magpie' }
  | { type: 'caught'; loot: Loot; count: number; points: number }
  /** She is gone. Points only when every present is back. */
  | { type: 'magpie-gone'; count: number; all: number; points: number }
  | { type: 'wreath-missed'; wreath: Wreath }
  | { type: 'close'; points: number }
  | { type: 'snowball'; ball: Snowball }
  | { type: 'giant' }
  | { type: 'heart'; warmth: number; points: number; x: number; y: number; s: number }
  /** Race the dawn: seconds won or lost. */
  | { type: 'time'; seconds: number }
  | { type: 'warm' }
  /** The last present of the night has reached the star of the tree, or gone past it. */
  | { type: 'crown'; hit: boolean; points: number; x: number; y: number; s: number }
  /** One of the last seconds of the year. Points only when all of them had a present. */
  | { type: 'stroke'; left: number; hit: boolean; points: number; x: number; s: number }
  | { type: 'multiplier'; value: number; up: boolean }
  | { type: 'arrived' }
  | { type: 'lost' };
