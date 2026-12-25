/** What a level of difficulty changes. The courses stay the same, apart from the daring ones. */
export interface Rules {
  hearts: number;
  /** How far from the middle of the chimney a present may land: to the side and along the flight. */
  reach: { x: number; s: number };
  /** Presents are thrown for the player when the ring is over a chimney. */
  autoThrow: boolean;
  /** A hit right in the middle earns nothing extra: against others, Santa's sure hand would beat every person. */
  noBonus?: boolean;
  /** For a small child: no stars that lead close to something dangerous, no curtains to fly over or under, and nothing in the middle of the way. */
  calm?: boolean;
}

export const LEVELS = ['gentle', 'classic', 'daring'] as const;
export type Level = (typeof LEVELS)[number];

export const RULES: Record<Level, Rules> = {
  daring: { hearts: 2, reach: { x: 2.1, s: 4 }, autoThrow: false },
  gentle: { hearts: 5, reach: { x: 3.4, s: 6 }, autoThrow: true, calm: true },
  classic: { hearts: 3, reach: { x: 2.6, s: 4.8 }, autoThrow: false },
};
