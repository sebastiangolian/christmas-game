import { Color } from 'three';
import { lerp } from '../core/math';
import type { Land } from '../game/nights';
import type { GroundLook } from './materials';
import type { CloudKind } from './models/clouds';
import type { SweetKind } from './models/sweets';
import type { ToyKind } from './models/toys';

/** Decorations next to the flight path and how many of them stand in 80 metres. */
export type PropKind =
  | SweetKind | CloudKind | ToyKind
  | 'pine' | 'pineTall' | 'pineLit' | 'birch' | 'lamp' | 'snowmanCute' | 'fence' | 'gifts' | 'candyCane'
  | 'rock' | 'crystal' | 'spire' | 'chalet' | 'church' | 'deer' | 'bonfire' | 'boat' | 'ship' | 'lighthouse' | 'stall' | 'skyscraper' | 'peak' | 'igloo' | 'banner'
  | 'people' | 'skaters' | 'carousel' | 'ferrisWheel' | 'windmill';

export interface LandLook {
  sky: { zenith: string; middle: string; horizon: string };
  /** Also the colour of the far distance. */
  fog: { color: string; near: number; far: number };
  /** `sun`: 0 the moon with its craters, 1 the rising sun. */
  moon: { color: string; intensity: number; size: number; sun: number };
  ambient: { sky: string; ground: string; intensity: number };
  aurora: { strength: number; low: string; high: string };
  mountains: { near: string; far: string; height: number };
  rim: string;
  ground: GroundLook;
  /** Height of the hills at the sides, metres. */
  hills: number;
  /** `side` is the steady wind that drives the flakes, metres per second. */
  snowfall: { amount: number; fall: number; side: number; /** 0 white flakes, 1 coloured sugar. */ sugar: number };
  /** 0 clear, 1 nothing but clouds in the sky. */
  storm: number;
  lamps: string;
  /** Light over the chimneys that wait for a present. */
  beam: string;
  props: Partial<Record<PropKind, number>>;
}

export const LANDS: Record<Land, LandLook> = {
  hollow: {
    sky: { zenith: '#050a26', middle: '#122a6b', horizon: '#4a68bd' },
    fog: { color: '#2c4790', near: 60, far: 290 },
    moon: { color: '#b9ccff', intensity: 1.1, size: 1, sun: 0 },
    ambient: { sky: '#6f8ff0', ground: '#2a2f5c', intensity: 0.5 },
    aurora: { strength: 0.12, low: '#4dffc3', high: '#7a6bff' },
    mountains: { near: '#1c3272', far: '#2c4790', height: 0.12 },
    rim: '#8fb2ff',
    ground: { snow: '#e6efff', shade: '#a9bff0', road: '#8fa0cc', roadWidth: 3.2, ice: 0, cake: 0 },
    hills: 15,
    snowfall: { amount: 0.45, fall: 2.2, side: 0.6, sugar: 0 },
    storm: 0,
    lamps: '#ffb45e',
    beam: '#ff5a78',
    props: { church: 0.75, pine: 16, pineTall: 8, pineLit: 1.6, lamp: 5, snowmanCute: 1.2, fence: 3, gifts: 0.8, candyCane: 1.5, birch: 2, people: 2.5, windmill: 0.5, carousel: 0.15 },
  },
  pines: {
    sky: { zenith: '#020c13', middle: '#08242d', horizon: '#30605b' },
    fog: { color: '#1d4549', near: 60, far: 270 },
    moon: { color: '#c9f2e8', intensity: 1.22, size: 0.8, sun: 0 },
    ambient: { sky: '#9ccfd6', ground: '#1d3a45', intensity: 0.60 },
    aurora: { strength: 1, low: '#3dffa0', high: '#8a5bff' },
    mountains: { near: '#0c2a30', far: '#1d4549', height: 0.16 },
    rim: '#7dffd0',
    ground: { snow: '#e2f3f3', shade: '#98c2cc', road: '#7fa5a8', roadWidth: 2.4, ice: 0, cake: 0 },
    hills: 20,
    snowfall: { amount: 0.35, fall: 1.8, side: 0.6, sugar: 0 },
    storm: 0,
    lamps: '#ffc46b',
    beam: '#ff5a78',
    props: { deer: 2.2, bonfire: 0.7, pine: 34, pineTall: 26, pineLit: 1, lamp: 2, snowmanCute: 0.6, rock: 4, birch: 4, fence: 1.5, people: 0.7, windmill: 0.25 },
  },
  harbour: {
    sky: { zenith: '#07141f', middle: '#1c3b47', horizon: '#509192' },
    fog: { color: '#46747a', near: 35, far: 215 },
    moon: { color: '#e4fbff', intensity: 1.33, size: 1.3, sun: 0 },
    ambient: { sky: '#a5d6de', ground: '#3c5a66', intensity: 0.63 },
    aurora: { strength: 0.65, low: '#5fffe0', high: '#5aa0ff' },
    mountains: { near: '#38555b', far: '#46747a', height: 0.07 },
    rim: '#c8f6ff',
    ground: { snow: '#e2f3f5', shade: '#a9cdd4', road: '#9fc0c8', roadWidth: 0, ice: 1, cake: 0 },
    hills: 7,
    snowfall: { amount: 0.6, fall: 1.6, side: 0.6, sugar: 0 },
    storm: 0.25,
    lamps: '#ffd08a',
    beam: '#ff5a78',
    props: { ship: 2.2, boat: 2.4, lighthouse: 0.45, lamp: 4, pine: 8, rock: 5, igloo: 1, fence: 1, banner: 1, gifts: 0.6, skaters: 1.4, people: 1.4 },
  },
  peaks: {
    sky: { zenith: '#0c061f', middle: '#2c1c50', horizon: '#ac306f' },
    fog: { color: '#5e3c73', near: 60, far: 280 },
    moon: { color: '#ffe0f2', intensity: 1.23, size: 1.1, sun: 0 },
    ambient: { sky: '#a99af0', ground: '#40386e', intensity: 0.55 },
    aurora: { strength: 0.55, low: '#ff7ad9', high: '#6d7bff' },
    mountains: { near: '#402c5a', far: '#5e3c73', height: 0.26 },
    rim: '#ffb8ee',
    ground: { snow: '#efeafa', shade: '#b3a9dc', road: '#9a90c4', roadWidth: 2.2, ice: 0, cake: 0 },
    hills: 46,
    snowfall: { amount: 0.5, fall: 2.6, side: 0.6, sugar: 0 },
    storm: 0,
    lamps: '#ffb170',
    beam: '#ff5a78',
    props: { peak: 3, spire: 3.4, chalet: 2.2, crystal: 7, pine: 12, pineTall: 6, rock: 8, lamp: 2, igloo: 0.6, people: 0.5 },
  },
  city: {
    sky: { zenith: '#0b061b', middle: '#261637', horizon: '#bc5714' },
    fog: { color: '#673d4b', near: 60, far: 290 },
    moon: { color: '#ffdcd0', intensity: 1.05, size: 0.9, sun: 0 },
    ambient: { sky: '#a79ae6', ground: '#5c3a50', intensity: 0.53 },
    aurora: { strength: 0.1, low: '#ffb45e', high: '#ff5bb0' },
    mountains: { near: '#39243f', far: '#673d4b', height: 0.05 },
    rim: '#ffc59a',
    ground: { snow: '#f0e8ee', shade: '#aea2cc', road: '#6e5a78', roadWidth: 4, ice: 0, cake: 0 },
    hills: 4,
    snowfall: { amount: 0.4, fall: 2, side: 0.6, sugar: 0 },
    storm: 0,
    lamps: '#ffbf5a',
    beam: '#ff5a78',
    props: { skyscraper: 9, lamp: 9, stall: 3, pineLit: 4, banner: 3, gifts: 2, candyCane: 2, pine: 4, snowmanCute: 1, people: 4, carousel: 0.5, ferrisWheel: 0.55 },
  },
  blizzard: {
    sky: { zenith: '#0c111e', middle: '#263244', horizon: '#557199' },
    fog: { color: '#4e627e', near: 22, far: 175 },
    moon: { color: '#dfe9ff', intensity: 1.02, size: 1.5, sun: 0 },
    ambient: { sky: '#aebfe0', ground: '#4d5872', intensity: 0.69 },
    aurora: { strength: 0, low: '#ffffff', high: '#ffffff' },
    mountains: { near: '#445062', far: '#4e627e', height: 0.14 },
    rim: '#dce8ff',
    ground: { snow: '#eaf0fa', shade: '#b3c1d8', road: '#a5b3ca', roadWidth: 2.6, ice: 0, cake: 0 },
    hills: 18,
    snowfall: { amount: 2.4, fall: 7, side: 15, sugar: 0 },
    storm: 0.8,
    lamps: '#ff9d5c',
    beam: '#ff5a78',
    props: { church: 0.4, candyCane: 6, igloo: 1.6, pine: 14, crystal: 4, lamp: 5, gifts: 1.4, banner: 1.4, rock: 3, pineLit: 1, people: 0.7 },
  },
  candy: {
    sky: { zenith: '#241a52', middle: '#8a4a96', horizon: '#ff9d8c' },
    fog: { color: '#b9628e', near: 70, far: 300 },
    moon: { color: '#ffd9d2', intensity: 1.2, size: 1.2, sun: 0 },
    ambient: { sky: '#ffb3dc', ground: '#7a3f6a', intensity: 0.52 },
    aurora: { strength: 0.3, low: '#ffd36b', high: '#ff6fc0' },
    mountains: { near: '#6b2f52', far: '#b9628e', height: 0.15 },
    rim: '#ffc4e2',
    ground: { snow: '#ffe3ee', shade: '#f3a8c8', road: '#6a3a26', roadWidth: 3.4, ice: 0, cake: 1 },
    hills: 30,
    snowfall: { amount: 0.6, fall: 1.5, side: 0.6, sugar: 1 },
    storm: 0,
    lamps: '#ff9ac0',
    beam: '#5a9dff',
    props: { cottonTree: 17, lollipop: 7, gumdrop: 6, donut: 2.4, iceCream: 1.5, cookie: 2, gingerMan: 2.6, candyCane: 7, lamp: 4, gifts: 0.6, carousel: 0.2 },
  },
  clouds: {
    sky: { zenith: '#16285e', middle: '#5f79cf', horizon: '#ffb36b' },
    fog: { color: '#d99a94', near: 80, far: 310 },
    moon: { color: '#ffd9a0', intensity: 2.15, size: 1.1, sun: 1 },
    ambient: { sky: '#bcc8ff', ground: '#d08a96', intensity: 0.72 },
    aurora: { strength: 0.12, low: '#ffd36b', high: '#ff8fc0' },
    mountains: { near: '#a8708c', far: '#d99a94', height: 0.1 },
    rim: '#ffd9a8',
    ground: { snow: '#fff3ea', shade: '#f1bfc6', road: '#ffffff', roadWidth: 0, ice: 0, cake: 0 },
    hills: 11,
    snowfall: { amount: 0.3, fall: 1.2, side: 1.2, sugar: 0 },
    storm: 0,
    lamps: '#ffc46b',
    beam: '#4a6bff',
    props: { cloudPuff: 15, isle: 4, castle: 0.6, rainbow: 0.55, airship: 0.7 },
  },
  pole: {
    sky: { zenith: '#050a2a', middle: '#1b2470', horizon: '#6a4fc0' },
    fog: { color: '#33449c', near: 65, far: 300 },
    moon: { color: '#eaf0ff', intensity: 1.65, size: 0.85, sun: 0 },
    ambient: { sky: '#9cb8ff', ground: '#37386c', intensity: 0.6 },
    aurora: { strength: 1.35, low: '#4dffb0', high: '#ff5fd0' },
    mountains: { near: '#262a6c', far: '#33449c', height: 0.13 },
    rim: '#a8b8ff',
    ground: { snow: '#eef4ff', shade: '#b0c2f2', road: '#c81f34', roadWidth: 3.6, ice: 0, cake: 0 },
    hills: 14,
    snowfall: { amount: 0.55, fall: 1.9, side: 0.6, sugar: 0 },
    storm: 0,
    lamps: '#ffb45e',
    beam: '#ff5a78',
    props: { nutcracker: 5, workshop: 1.7, northPole: 0.45, teddy: 1.8, blocks: 2.2, bauble: 2.4, elves: 3.2, penguins: 1.8, pine: 13, pineLit: 3, candyCane: 3, gifts: 2.4, lamp: 3, carousel: 0.25 },
  },
  newyear: {
    sky: { zenith: '#04041a', middle: '#1c1250', horizon: '#8a3f9c' },
    fog: { color: '#3d2a72', near: 65, far: 300 },
    moon: { color: '#d8ccff', intensity: 1.1, size: 0.7, sun: 0 },
    ambient: { sky: '#a493f0', ground: '#46306a', intensity: 0.56 },
    aurora: { strength: 0.06, low: '#ffd36b', high: '#ff5fd0' },
    mountains: { near: '#241850', far: '#3d2a72', height: 0.06 },
    rim: '#c9b0ff',
    ground: { snow: '#ebe6fb', shade: '#a99bdc', road: '#5c4f86', roadWidth: 4, ice: 0, cake: 0 },
    hills: 6,
    snowfall: { amount: 0.3, fall: 1.7, side: 0.6, sugar: 1 },
    storm: 0,
    lamps: '#ffcf5a',
    beam: '#ff5a78',
    props: { skyscraper: 8, skyLanterns: 3.4, lamp: 9, stall: 3, pineLit: 4, banner: 5, people: 6, elves: 1, ferrisWheel: 0.6, carousel: 0.5, gifts: 1.6, snowmanCute: 1.4, pine: 3 },
  },
};

const mixColor = (a: string, b: string, t: number): string => `#${new Color(a).lerp(new Color(b), t).getHexString()}`;

/** Halfway between two values of the same shape: numbers and colours are mixed, the rest is kept. */
const blend = <T>(a: T, b: T, t: number): T => {
  if (typeof a === 'number') return lerp(a, b as number, t) as T;
  if (typeof a === 'string') return mixColor(a, b as string, t) as T;
  return Object.fromEntries(Object.entries(a as object).map(([key, value]) => [key, blend(value, (b as Record<string, unknown>)[key], t)])) as T;
};

/** Sky, light and weather on the way from one land to the next. */
export const landBetween = (a: Land, b: Land, t: number): LandLook => {
  if (t <= 0 || a === b) return LANDS[a];
  const { props, ...from } = LANDS[a];
  const { props: _, ...to } = LANDS[b];
  return { ...blend(from, to, t), props };
};
