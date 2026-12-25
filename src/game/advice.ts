import type { Fault } from './events';
import type { HazardKind } from './nights';

/** What went wrong on a flight, counted while it happened. */
export interface Mishaps {
  /** Throws beside a chimney, by what was wrong with them. */
  faults: Partial<Record<Fault, number>>;
  /** Marked chimneys that nobody threw at. */
  skipped: number;
  /** Hits by what was hit. */
  hits: Partial<Record<HazardKind | 'snowball', number>>;
}

export const noMishaps = (): Mishaps => ({ faults: {}, skipped: 0, hits: {} });

const AVOID: Record<HazardKind | 'snowball', string> = {
  snowball: 'Snowballs hit you most. Leave the red ring as soon as it shows.',
  snowman: 'Snowballs hit you most. Leave the red ring as soon as it shows.',
  cloud: 'Clouds hit you most. Go around them early, above or below too.',
  balloon: 'Balloons hit you most. Go around them early, above or below too.',
  geese: 'The geese hit you most. Fly above or below them.',
  plane: 'The toy planes hit you most. Fly above or below them.',
  thunder: 'Lightning hit you most. Fly past beside the dark clouds.',
  pine: 'Tall trees hit you most. Fly high, or go around them early.',
  tower: 'Towers hit you most. Go around them early.',
  arch: 'Ice arches hit you most. Line up with the opening while it is still far.',
  lollipop: 'Lollipops hit you most. Go around them early.',
  geyser: 'Geysers hit you most. Fly past beside them, or while they are low.',
  jack: 'The boxes hit you most. Fly past beside them, or while they are closed.',
  lanternsHigh: 'Lanterns hit you most. The yellow stars show whether the way is over or under them.',
  lanternsLow: 'Lanterns hit you most. The yellow stars show whether the way is over or under them.',
  bankHigh: 'Banks of cloud hit you most. The yellow stars show whether the way is over or under them.',
  bankLow: 'Banks of cloud hit you most. The yellow stars show whether the way is over or under them.',
  rocket: 'Rockets hit you most. Stay beside them until the sparks are gone.',
};

const THROWS: Record<Fault, string> = {
  early: 'Most misses came too early. Wait until the ring closes and turns green.',
  late: 'Most misses came too late. Throw as soon as the ring turns green.',
  left: 'Most misses fell too far left. Let the ring glide right over the chimney.',
  right: 'Most misses fell too far right. Let the ring glide right over the chimney.',
};

/** The largest number, if it is clearly the largest. */
const main = <K extends string>(counts: Partial<Record<K, number>>, least: number, share: number): K | null => {
  const entries = Object.entries(counts) as [K, number][];
  const all = entries.reduce((sum, [, count]) => sum + count, 0);
  const [key, count] = entries.reduce<[K | null, number]>((best, entry) => (entry[1] > best[1] ? entry : best), [null, 0]);
  return key && count >= least && count / all >= share ? key : null;
};

/** Where more points are, for somebody who has every star. `trails`: those of blue stars that were left. */
export const richerWith = ({ hits }: Mishaps, trails: number, perfects: number, delivered: number): string | null => {
  const hurt = Object.values(hits).reduce((sum, count) => sum + count, 0);
  if (hurt) return `${hurt === 1 ? 'The hit took' : 'Every hit takes'} the whole multiplier, and it needs twelve presents in a row to be back at x5.`;
  if (trails) return `${trails === 1 ? 'A trail' : `${trails} trails`} of blue stars ${trails === 1 ? 'was' : 'were'} left. Whoever catches a whole one gets points and the next step of the multiplier.`;
  return perfects < delivered * 0.7 ? 'A throw right through the middle of the ring is worth half as much again.' : null;
};

/** One thing to do better next time, or nothing when no mistake stands out. */
export const adviceFor = ({ faults, skipped, hits }: Mishaps, lost: boolean, autoThrow: boolean): string | null => {
  const danger = main(hits, 2, 0.5);
  if (lost) return danger && AVOID[danger];
  if (autoThrow) return skipped > 4 ? 'Santa throws when the ring is over a chimney. Bring it there in time.' : null;
  const wasted = Object.values(faults).reduce((sum, count) => sum + count, 0);
  if (skipped > 5 && skipped > wasted) return `${skipped} chimneys got no throw. Move on to the next light sooner.`;
  const fault = main(faults, 4, 0.55);
  return fault && THROWS[fault];
};
