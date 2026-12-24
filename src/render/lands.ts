import type { Land } from '../game/nights';
import type { GroundLook } from './materials';

/** Decorations next to the flight path and how many of them stand in 80 metres. */
export type PropKind =
  | 'pine' | 'pineTall' | 'pineLit' | 'birch' | 'lamp' | 'snowmanCute' | 'fence' | 'gifts' | 'candyCane'
  | 'rock' | 'crystal' | 'boat' | 'lighthouse' | 'stall' | 'skyscraper' | 'peak' | 'igloo' | 'banner';

export interface LandLook {
  sky: { zenith: string; middle: string; horizon: string };
  /** Also the colour of the far distance. */
  fog: { color: string; near: number; far: number };
  moon: { color: string; intensity: number; size: number };
  ambient: { sky: string; ground: string; intensity: number };
  aurora: { strength: number; low: string; high: string };
  mountains: { near: string; far: string; height: number };
  rim: string;
  ground: GroundLook;
  /** Height of the hills at the sides, metres. */
  hills: number;
  snowfall: { amount: number; fall: number };
  lamps: string;
  props: Partial<Record<PropKind, number>>;
}

export const LANDS: Record<Land, LandLook> = {
  hollow: {
    sky: { zenith: '#050a26', middle: '#122a6b', horizon: '#4a68bd' },
    fog: { color: '#2c4790', near: 60, far: 290 },
    moon: { color: '#b9ccff', intensity: 1.25, size: 1 },
    ambient: { sky: '#6f8ff0', ground: '#2a2f5c', intensity: 0.62 },
    aurora: { strength: 0.12, low: '#4dffc3', high: '#7a6bff' },
    mountains: { near: '#1c3272', far: '#2c4790', height: 0.12 },
    rim: '#8fb2ff',
    ground: { snow: '#e6efff', shade: '#a9bff0', road: '#8fa0cc', roadWidth: 3.2, ice: 0 },
    hills: 15,
    snowfall: { amount: 0.45, fall: 2.2 },
    lamps: '#ffb45e',
    props: { pine: 16, pineTall: 8, pineLit: 1.6, lamp: 5, snowmanCute: 1.2, fence: 3, gifts: 0.8, candyCane: 1.5, birch: 2 },
  },
  pines: {
    sky: { zenith: '#04131f', middle: '#0d3a48', horizon: '#4d9b92' },
    fog: { color: '#2f7076', near: 60, far: 270 },
    moon: { color: '#c9f2e8', intensity: 1.7, size: 0.8 },
    ambient: { sky: '#6fd0bd', ground: '#1d3a45', intensity: 1.35 },
    aurora: { strength: 1, low: '#3dffa0', high: '#8a5bff' },
    mountains: { near: '#14444d', far: '#2f7076', height: 0.16 },
    rim: '#7dffd0',
    ground: { snow: '#d8f1ee', shade: '#8fc0c4', road: '#7fa5a8', roadWidth: 2.4, ice: 0 },
    hills: 20,
    snowfall: { amount: 0.35, fall: 1.8 },
    lamps: '#ffc46b',
    props: { pine: 34, pineTall: 26, pineLit: 1, lamp: 2, snowmanCute: 0.6, rock: 4, birch: 4, fence: 1.5 },
  },
  harbour: {
    sky: { zenith: '#0b2233', middle: '#2f6276', horizon: '#a9cfd0' },
    fog: { color: '#86b4ba', near: 35, far: 215 },
    moon: { color: '#e4fbff', intensity: 1.7, size: 1.3 },
    ambient: { sky: '#a5d6de', ground: '#3c5a66', intensity: 1.45 },
    aurora: { strength: 0.2, low: '#5fffe0', high: '#5aa0ff' },
    mountains: { near: '#5d8d98', far: '#86b4ba', height: 0.07 },
    rim: '#c8f6ff',
    ground: { snow: '#e2f3f5', shade: '#a9cdd4', road: '#9fc0c8', roadWidth: 0, ice: 1 },
    hills: 7,
    snowfall: { amount: 0.6, fall: 1.6 },
    lamps: '#ffd08a',
    props: { boat: 2.4, lighthouse: 0.45, lamp: 4, pine: 8, rock: 5, igloo: 1, fence: 1, banner: 1, gifts: 0.6 },
  },
  peaks: {
    sky: { zenith: '#140a34', middle: '#4a2f86', horizon: '#e08fb8' },
    fog: { color: '#9a70b4', near: 60, far: 280 },
    moon: { color: '#ffe0f2', intensity: 1.9, size: 1.1 },
    ambient: { sky: '#c49bf0', ground: '#46346e', intensity: 1.4 },
    aurora: { strength: 0.55, low: '#ff7ad9', high: '#6d7bff' },
    mountains: { near: '#6a4a96', far: '#9a70b4', height: 0.26 },
    rim: '#ffb8ee',
    ground: { snow: '#f3e6fb', shade: '#b79fdc', road: '#a78fc8', roadWidth: 2.2, ice: 0 },
    hills: 46,
    snowfall: { amount: 0.5, fall: 2.6 },
    lamps: '#ffb170',
    props: { peak: 3, crystal: 7, pine: 12, pineTall: 6, rock: 8, lamp: 2, igloo: 0.6 },
  },
  city: {
    sky: { zenith: '#120a2c', middle: '#3d2358', horizon: '#ee9a62' },
    fog: { color: '#a4647a', near: 60, far: 290 },
    moon: { color: '#ffe2c0', intensity: 1.5, size: 0.9 },
    ambient: { sky: '#c79ad0', ground: '#5c3a50', intensity: 1.35 },
    aurora: { strength: 0.1, low: '#ffb45e', high: '#ff5bb0' },
    mountains: { near: '#5c3a66', far: '#a4647a', height: 0.05 },
    rim: '#ffc59a',
    ground: { snow: '#f4e4e8', shade: '#b69ac0', road: '#6e5a78', roadWidth: 4, ice: 0 },
    hills: 4,
    snowfall: { amount: 0.4, fall: 2 },
    lamps: '#ffbf5a',
    props: { skyscraper: 9, lamp: 9, stall: 3, pineLit: 4, banner: 3, gifts: 2, candyCane: 2, pine: 4, snowmanCute: 1 },
  },
  blizzard: {
    sky: { zenith: '#141c30', middle: '#3d506e', horizon: '#aebdd2' },
    fog: { color: '#8fa1ba', near: 22, far: 175 },
    moon: { color: '#dfe9ff', intensity: 1.2, size: 1.5 },
    ambient: { sky: '#aebfe0', ground: '#4d5872', intensity: 1.6 },
    aurora: { strength: 0, low: '#ffffff', high: '#ffffff' },
    mountains: { near: '#70829c', far: '#8fa1ba', height: 0.14 },
    rim: '#dce8ff',
    ground: { snow: '#eaf0fa', shade: '#b3c1d8', road: '#a5b3ca', roadWidth: 2.6, ice: 0 },
    hills: 18,
    snowfall: { amount: 1, fall: 5 },
    lamps: '#ff9d5c',
    props: { candyCane: 6, igloo: 1.6, pine: 14, crystal: 4, lamp: 5, gifts: 1.4, banner: 1.4, rock: 3, pineLit: 1 },
  },
};
