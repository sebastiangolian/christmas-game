import { clamp } from '../core/math';
import { MAX_Y, MIN_Y } from './course';
import type { Controls } from './flight';
import { Flight, STEP } from './flight';
import type { Night } from './nights';
import { alongTrail, autopilot } from './pilot';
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
  /** Metres above the good line, so the pale sleigh is not hidden behind the own one. */
  lift: number;
  /** Takes the trails of blue stars, and gives three presents where many live. */
  brave: boolean;
}

const WHO = [
  { name: 'Elf Pim', team: 'huskies', lift: 4, brave: false },
  { name: 'Mrs. Claus', team: 'unicorns', lift: 4, brave: false },
  { name: 'the North Wind', team: 'bears', lift: 3, brave: true },
] as const;

/**
 * The three of every night: who leaves out what, and the points that come out of it. The rules fly them, so nothing else has to be kept.
 * When something else on a course moves a few stars, the numbers stay: nobody loses an opponent who was beaten.
 * Most people beat the first one soon and the second one on a good flight. The third one takes every blue trail, so whoever wants to beat him can follow.
 */
const LADDER: Record<string, readonly (readonly [leaves: number, sure: boolean, points: number])[]> = {
  hollow: [[7, true, 15400], [14, true, 19450], [14, true, 24680]],
  pines: [[14, false, 19950], [7, true, 23850], [14, true, 32860]],
  harbour: [[7, false, 15700], [11, true, 27000], [7, true, 37080]],
  peaks: [[6, true, 16750], [11, true, 24300], [18, true, 34770]],
  city: [[8, false, 20820], [7, true, 31370], [9, true, 41000]],
  blizzard: [[6, true, 16250], [7, true, 21700], [11, true, 29930]],
  candy: [[7, false, 21500], [9, true, 34200], [9, true, 45630]],
  clouds: [[8, false, 19340], [11, true, 33890], [7, true, 44850]],
  pole: [[9, false, 22950], [7, true, 32350], [7, true, 53730]],
  newyear: [[7, false, 22800], [8, true, 37150], [14, true, 53060]],
};

/** The same three on a course that nobody has seen before. Tried on many days: each is better than the one before. */
const TODAY = [[7, false], [8, true], [14, true]] as const;

/** From the slowest to the best, on a night of the journey. */
export const opponentsOf = (nightId: string): Opponent[] =>
  (LADDER[nightId] ?? []).map(([leaves, sure, points], i) => ({ ...WHO[i]!, team: teamById(WHO[i]!.team), points, leaves, sure }));

/** Who flies over any course. Over today's flight they fly only when somebody asks for it, a moment for each. */
export const opponentsOver = (night: Night): Opponent[] =>
  night.id !== 'daily' ? opponentsOf(night.id) : TODAY.map(([leaves, sure], i) => {
    const who = { ...WHO[i]!, team: teamById(WHO[i]!.team), points: 0, leaves, sure };
    return { ...who, points: flightOf(night, who).total };
    // On a few days somebody has bad luck.
  }).sort((a, b) => a.points - b.points);

/** The first one above the best score of a classic flight, or nobody when all of them are beaten. */
export const firstAbove = (opponents: readonly Opponent[], best = 0): Opponent | null => opponents.find(({ points }) => points >= best) ?? null;

export const nextOpponent = (nightId: string, best = 0): Opponent | null => firstAbove(opponentsOf(nightId), best);

/** How many of the three somebody has left behind. */
export const beatenOn = (nightId: string, best = 0): number => opponentsOf(nightId).filter(({ points }) => points < best).length;

const flown = new Map<string, Trace>();

/** Higher or lower than the good line, except where there is only one way through. */
const lifted = ({ course, s }: Flight, controls: Controls, lift: number): Controls => {
  const { goal } = controls;
  if (!goal || course.curtains.some((curtain) => Math.abs(curtain.s - s) < 60)) return controls;
  return { ...controls, goal: { x: goal.x, y: clamp(goal.y + lift, MIN_Y, MAX_Y) } };
};

/** The flight of an opponent over a night. */
export const flightOf = (night: Night, { name, leaves, sure, lift, brave }: Opponent): Trace => {
  const key = `${night.id} ${night.seed} ${name}`;
  const known = flown.get(key);
  if (known) return known;
  const flight = new Flight(night, night.seed, { ...RULES.classic, noBonus: !sure });
  const trace = new Trace();
  while (flight.phase === 'flying') {
    const safe = autopilot(flight);
    const trail = brave ? alongTrail(flight) : null;
    const controls: Controls = trail ? { ...safe, goal: trail } : lifted(flight, safe, lift);
    const { target } = flight.aim;
    const isEnough = target && (target.id % leaves === leaves - 1 || (!brave && flight.isServed(target)));
    flight.step(isEnough ? { ...controls, throwing: false } : controls, STEP);
    flight.drainEvents();
    trace.follow(flight);
  }
  trace.close(flight);
  flown.set(key, trace);
  return trace;
};
