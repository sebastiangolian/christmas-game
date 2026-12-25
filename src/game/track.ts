import { noise1, smoothstep } from '../core/math';
import { CHUNK } from './course';
import { landAt, type Land, type Night } from './nights';

const WITH_TRAIN: ReadonlySet<Land> = new Set(['hollow', 'pines', 'city', 'peaks', 'pole']);

/** The railway goes into a tunnel shortly before the square with the tree. */
export const trackEnd = (night: Night): number => Math.floor((night.length - 60) / CHUNK) * CHUNK;

/** A railway runs along the right side of the valley. */
export const hasTrack = (night: Night, s: number): boolean =>
  WITH_TRAIN.has(landAt(night, s).land) && !night.lands && !night.duel && s < trackEnd(night);

/** Middle of the track. Wide, slow bends, always outside the houses the sleigh visits. */
export const trackX = (s: number): number => 21.5 + noise1(s * 0.0065, 41) * 1.6 + noise1(s * 0.017, 43) * 0.7;

/** Height of the rails. The ground is levelled to them. */
export const trackY = (s: number): number => 0.55 + (noise1(s * 0.008, 47) + 1) * 0.6;

/** 1 on the embankment, 0 away from it. */
export const onTrack = (x: number, s: number): number => 1 - smoothstep(2.1, 5, Math.abs(x - trackX(s)));
