/** What people are called who have flown this far through Endless Night, in metres. */
export interface Rank {
  metres: number;
  name: string;
}

export const RANKS: readonly Rank[] = [
  { metres: 3000, name: 'Night Owl' },
  { metres: 6000, name: 'Star Wanderer' },
  { metres: 10_000, name: 'Comet Rider' },
  { metres: 15_000, name: 'Neighbour of the Moon' },
  { metres: 25_000, name: 'Friend of the Dawn' },
];

/** The same for a race against the dawn, which is over sooner. */
export const DAWN_RANKS: readonly Rank[] = [
  { metres: 2000, name: 'Early Bird' },
  { metres: 4000, name: 'Dawn Chaser' },
  { metres: 6000, name: 'Keeper of the Night' },
  { metres: 9000, name: 'Shadow of the Sun' },
  { metres: 13_000, name: 'Master of the Dawn' },
];

/** With the right word before it. */
export const called = ({ name }: Rank): string => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;

const ranks = (race: boolean): readonly Rank[] => (race ? DAWN_RANKS : RANKS);

/** The highest rank for the longest flight so far. `race`: against the dawn. */
export const rankOf = (distance: number, race = false): Rank | null => ranks(race).filter(({ metres }) => distance >= metres).at(-1) ?? null;

export const nextRank = (distance: number, race = false): Rank | null => ranks(race).find(({ metres }) => distance < metres) ?? null;
