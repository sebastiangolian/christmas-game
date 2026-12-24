import type { HouseKind } from './houses';

export type Land = 'hollow' | 'pines' | 'harbour' | 'peaks' | 'city' | 'blizzard';
export type HazardKind = 'cloud' | 'balloon' | 'pine' | 'tower' | 'snowman' | 'arch';

/** A value that changes from the start of a night to its end. */
export type Ramp = readonly [start: number, end: number];

export interface Night {
  id: string;
  name: string;
  land: Land;
  /** One line shown on the map. */
  hint: string;
  /** Metres to the Christmas tree at the end. Infinity: the night never ends. */
  length: number;
  /** Metres per second. */
  speed: Ramp;
  /** Metres between marked chimneys. */
  gap: Ramp;
  /** Metres between hazards. */
  hazardGap: Ramp;
  hazards: Partial<Record<HazardKind, number>>;
  houses: Partial<Record<HouseKind, number>>;
  /** The Snow Giant waits after this many metres. The night ends when his heart is warm. */
  giantAt?: number;
  /** Strength of side gusts, metres per second. */
  wind: number;
}

export const NIGHTS: readonly Night[] = [
  {
    id: 'hollow',
    name: 'Snowy Hollow',
    land: 'hollow',
    hint: 'A quiet village and a clear sky. Line up the ring and throw.',
    length: 1900,
    speed: [21, 24],
    gap: [80, 56],
    hazardGap: [220, 110],
    hazards: { cloud: 3, pine: 1 },
    houses: { cottage: 4, cabin: 1, townhouse: 1, gingerbread: 1 },
    wind: 0,
  },
  {
    id: 'pines',
    name: 'Whispering Pines',
    land: 'pines',
    hint: 'The forest is tall and the snowmen have good aim.',
    length: 2100,
    speed: [23, 26],
    gap: [72, 50],
    hazardGap: [110, 62],
    hazards: { pine: 4, snowman: 2, cloud: 1 },
    houses: { cabin: 4, lodge: 2 },
    wind: 0,
  },
  {
    id: 'harbour',
    name: 'Frozen Harbour',
    land: 'harbour',
    hint: 'Fog over the ice. Balloons drift without lights.',
    length: 2200,
    speed: [24, 27],
    gap: [66, 46],
    hazardGap: [95, 55],
    hazards: { balloon: 4, cloud: 2, tower: 1 },
    houses: { cottage: 2, townhouse: 3, cabin: 1 },
    wind: 1.5,
  },
  {
    id: 'peaks',
    name: 'Crystal Peaks',
    land: 'peaks',
    hint: 'Ice arches and mountain wind. Hold your line.',
    length: 2300,
    speed: [25, 28],
    gap: [66, 46],
    hazardGap: [90, 52],
    hazards: { arch: 3, cloud: 2, pine: 2, snowman: 1 },
    houses: { lodge: 3, cabin: 2 },
    wind: 3.5,
  },
  {
    id: 'city',
    name: 'Lantern City',
    land: 'city',
    hint: 'Chimneys high and low, and everyone is awake.',
    length: 2500,
    speed: [26, 30],
    gap: [54, 40],
    hazardGap: [80, 46],
    hazards: { tower: 3, balloon: 3, cloud: 2 },
    houses: { townhouse: 3, highrise: 3, gingerbread: 1 },
    wind: 1,
  },
  {
    id: 'blizzard',
    name: 'The Great Blizzard',
    land: 'blizzard',
    hint: 'Something enormous is lonely at the North Pole.',
    length: 2300,
    giantAt: 1640,
    speed: [26, 30],
    gap: [60, 44],
    hazardGap: [70, 44],
    hazards: { cloud: 4, snowman: 3, pine: 2, arch: 1 },
    houses: { gingerbread: 3, cottage: 2, lodge: 1 },
    wind: 3,
  },
];

export const ENDLESS: Night = {
  id: 'endless',
  name: 'Endless Night',
  land: 'hollow',
  hint: 'No dawn, no tree, no mercy. How far can you fly?',
  length: Infinity,
  speed: [23, 38],
  gap: [66, 44],
  hazardGap: [110, 38],
  hazards: { cloud: 3, pine: 2, balloon: 2, snowman: 2, tower: 1, arch: 1 },
  houses: { cottage: 2, cabin: 2, townhouse: 2, gingerbread: 2, lodge: 1, highrise: 1 },
  wind: 1,
};

/** Endless Night reaches its top difficulty after this many metres. */
const ENDLESS_RAMP = 6000;

/** 0 at the start of a night, 1 at its hardest. */
export const difficulty = (night: Night, s: number): number =>
  Math.min(1, Math.max(0, s / (Number.isFinite(night.length) ? night.length : ENDLESS_RAMP)));

export const ramp = ([start, end]: Ramp, t: number): number => start + (end - start) * t;
