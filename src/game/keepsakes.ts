import type { NightRecord, Progress } from '../progress';
import { NIGHTS } from './nights';

/** What a night gives for the player's own tree, by its id. */
const NAMES: Record<string, string> = {
  hollow: 'Little house',
  pines: 'Pine cone',
  harbour: 'Balloon',
  peaks: 'Ice crystal',
  city: 'Lantern',
  blizzard: "Giant's heart",
  candy: 'Lollipop',
  clouds: 'Morning sun',
  pole: 'Drum',
  newyear: 'Midnight clock',
};

export interface Keepsake {
  /** The night it comes from. */
  id: string;
  /** Place on the tree, always the same one. */
  place: number;
  /** In a golden ring: the night was also won on a daring flight. */
  golden: boolean;
}

/** Seconds after the arrival when a new piece is hung up. */
export const HANGING = 3;

export const keepsakeName = (id: string): string => NAMES[id]!;

export const KEEPSAKES = NIGHTS.map(({ id }) => id);

const has = (record: NightRecord | undefined): boolean => (record?.rating ?? 0) > 0;

/** Everything that hangs on the tree: one piece for every night with a star. */
export const keepsakes = (progress: Progress): Keepsake[] =>
  KEEPSAKES.flatMap((id, place) => (has(progress[id]) ? [{ id, place, golden: progress[id]!.crown ?? false }] : []));

/** Pieces that a flight has just brought, or put into a golden ring. */
export const newKeepsakes = (before: Progress, now: Progress): Keepsake[] => {
  const old = keepsakes(before);
  return keepsakes(now).filter(({ id, golden }) => !old.some((piece) => piece.id === id && piece.golden === golden));
};
