import { clamp } from '../core/math';
import { CHUNK, HALF_WIDTH, MAX_Y, MIN_Y } from './course';
import type { Target } from './course';
import { crossing, type Controls, type Flight } from './flight';
import { GIANT_FLIGHT } from './giant';
import { distanceTo, hazardShapes, isForBigOnes } from './hazards';

/** Turns a goal aside from everything that would hit the sleigh on the way there. */
const avoid = (flight: Flight, goal: { x: number; y: number }): { x: number; y: number } => {
  let { x } = goal;
  const lookAhead = flight.s + flight.speed * 0.9;
  for (const index of [0, 1]) {
    for (const hazard of flight.course.chunk(Math.floor(flight.s / 80) + index).hazards) {
      if (hazard.s < flight.s - 3 || hazard.s > lookAhead || (flight.rules.calm && isForBigOnes(hazard))) continue;
      for (const shape of hazardShapes(hazard, flight.time + 0.4)) {
        // The good line has the height for it.
        if (shape.type === 'curtain') continue;
        const room = distanceTo(shape, x, goal.y, hazard.s);
        if (room < 2.4) x += (x >= shape.x ? 1 : -1) * (2.4 - room);
      }
    }
  }
  for (const ball of flight.snowballs) {
    const { eta, x: side } = crossing(ball, flight);
    if (eta < 0 || eta > 1) continue;
    const room = Math.abs(side - x);
    if (room < 2.6) x += (x >= side && side < HALF_WIDTH - 2.6 ? 1 : -1) * (2.6 - room);
  }
  return { x: clamp(x, -HALF_WIDTH, HALF_WIDTH), y: clamp(goal.y, MIN_Y, MAX_Y) };
};

/** The line of a careful pilot a moment ahead, against the wind. */
const line = (flight: Flight): { x: number; y: number } => {
  const { x, y } = flight.course.guide(flight.s + flight.speed * 0.12);
  return { x: x - flight.gust / 5.5, y };
};

/** In front of the giant while his heart is cold. */
const giantX = ({ giant }: Flight): number | null => (giant && !giant.warm ? giant.x(GIANT_FLIGHT + 0.15) : null);

/** Flies by itself: for the scene behind the menu and to check that every night can be finished. */
/** Nothing dangerous in the next second and a half. */
const isClear = ({ course, s, speed }: Flight): boolean =>
  [0, 1].every((next) => course.chunk(Math.floor(s / CHUNK) + next).hazards.every((hazard) => hazard.s < s - 3 || hazard.s > s + speed * 1.5));

/** In front of the star that waits for the last present, as soon as the way is free. */
const crownX = (flight: Flight): number | null => (flight.crown?.state === 'open' && isClear(flight) ? flight.crown.x(flight.time + 0.15) : null);

/** Not at the edge of the ring: a moment later the star would be gone. */
const hitsCrown = ({ aim, crown, time, x }: Flight): boolean => aim.crown === true && Math.abs(x - crown!.x(time)) < 1.2;

export const autopilot = (flight: Flight): Controls => {
  const { x, y } = line(flight);
  const { target, perfect, s } = flight.aim;
  return {
    x: 0,
    y: 0,
    goal: avoid(flight, { x: giantX(flight) ?? crownX(flight) ?? x, y }),
    throwing: flight.aim.giant ?? (flight.aim.crown !== null ? hitsCrown(flight) : target !== null && (perfect || s >= target.s)),
  };
};

/** Santa steers, and somebody else decides when to throw. */
export const steered = (flight: Flight, throwing: boolean): Controls => ({ ...autopilot(flight), throwing });

/** The next blue star for somebody who takes every trail on the way. */
export const alongTrail = ({ course, s, speed, gust }: Flight): { x: number; y: number } | null => {
  const near = [0, 1].flatMap((i) => course.chunk(Math.floor(s / CHUNK) + i).dares).find(({ stars }) => stars.at(-1)!.s > s - 1 && stars[0]!.s < s + 22);
  const next = near?.stars.find((star) => star.s > s + speed * 0.1);
  return next ? { x: next.x - gust / 5.5, y: next.y } : null;
};

/**
 * Flies for a small child who only taps: to every chimney that was tapped, one after another, around what is in the way.
 * Chimneys that nobody has tapped are left out.
 */
export class Errands {
  private chimneys: Target[] = [];
  private place: number | null = null;

  constructor(readonly flight: Flight) {}

  /** This chimney too. */
  visit(target: Target): void {
    if (!this.chimneys.includes(target)) this.chimneys.push(target);
  }

  /** Just there, when there is no chimney to visit. */
  go(x: number): void {
    this.place = x;
  }

  /** Where to fly now, or nothing when nobody has asked for anything. */
  goal(): { x: number; y: number } | null {
    const { flight } = this;
    this.chimneys = this.chimneys.filter((target) => target.s > flight.s && !flight.isServed(target)).sort((a, b) => a.s - b.s);
    const [next] = this.chimneys;
    // On the way to a chimney the good line has the right height too.
    if (next) this.place = next.x;
    const x = giantX(flight) ?? crownX(flight) ?? this.place;
    return x === null ? null : avoid(flight, { x: x - flight.gust / 5.5, y: line(flight).y });
  }
}
