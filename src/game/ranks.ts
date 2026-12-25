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

/** The highest rank for the longest flight so far. */
export const rankOf = (distance: number): Rank | null => RANKS.filter(({ metres }) => distance >= metres).at(-1) ?? null;

export const nextRank = (distance: number): Rank | null => RANKS.find(({ metres }) => distance < metres) ?? null;
