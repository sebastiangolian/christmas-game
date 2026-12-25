import type { Controls } from './flight';
import { Flight, STEP } from './flight';
import type { Night } from './nights';
import { autopilot } from './pilot';
import { RULES } from './rules';
import { teamById, type Team } from './teams';
import { Trace } from './trace';

/** Somebody from the story who flies over a night, always in the same way. */
export interface Opponent {
  name: string;
  team: Team;
  points: number;
  /** Every how many chimneys one is left out. */
  leaves: number;
  /** Hits the middle of a chimney, which is worth more. */
  sure: boolean;
}

const WHO = [['Elf Pim', 'huskies'], ['Mrs. Claus', 'unicorns'], ['the North Wind', 'bears']] as const;

/**
 * The three of every night: who leaves out what, and the points that come out of it. The rules fly them, so nothing else has to be kept.
 * Most people beat the first one soon and the second one on a good flight. The third one takes blue trails or a very sure hand.
 */
const LADDER: Record<string, readonly (readonly [leaves: number, sure: boolean, points: number])[]> = {
  hollow: [[7, false, 15370], [18, false, 18870], [14, true, 23970]],
  pines: [[9, false, 20760], [6, true, 23960], [12, true, 31460]],
  harbour: [[5, true, 19050], [14, false, 27250], [14, true, 36450]],
  peaks: [[4, false, 15950], [8, false, 24700], [14, true, 33450]],
  city: [[5, true, 20870], [11, false, 30620], [9, true, 38170]],
  blizzard: [[3, false, 17440], [6, true, 21590], [9, false, 28340]],
  candy: [[4, true, 19860], [14, false, 32510], [9, true, 43460]],
  clouds: [[5, false, 19630], [9, false, 32480], [8, true, 43380]],
  pole: [[6, true, 20000], [9, false, 29900], [9, true, 40350]],
  newyear: [[6, true, 20110], [11, false, 36360], [25, true, 51860]],
};

/** From the slowest to the best. None on courses that are another one every day. */
export const opponentsOf = (nightId: string): Opponent[] =>
  (LADDER[nightId] ?? []).map(([leaves, sure, points], i) => ({ name: WHO[i]![0], team: teamById(WHO[i]![1]), points, leaves, sure }));

/** The first one above the best score of a classic flight, or nobody when all of them are beaten. */
export const nextOpponent = (nightId: string, best = 0): Opponent | null => opponentsOf(nightId).find(({ points }) => points >= best) ?? null;

/** How many of the three somebody has left behind. */
export const beatenOn = (nightId: string, best = 0): number => opponentsOf(nightId).filter(({ points }) => points < best).length;

const flown = new Map<string, Trace>();

/** The flight of an opponent over a night of the journey. */
export const flightOf = (night: Night, { name, leaves, sure }: Opponent): Trace => {
  const key = `${night.id} ${name}`;
  const known = flown.get(key);
  if (known) return known;
  const flight = new Flight(night, night.seed, { ...RULES.classic, noBonus: !sure });
  const trace = new Trace();
  while (flight.phase === 'flying') {
    const controls: Controls = autopilot(flight);
    const { target } = flight.aim;
    flight.step(target && target.id % leaves === leaves - 1 ? { ...controls, throwing: false } : controls, STEP);
    flight.drainEvents();
    trace.follow(flight);
  }
  trace.close(flight);
  flown.set(key, trace);
  return trace;
};
