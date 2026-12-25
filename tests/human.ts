import { clamp } from '../src/core/math';
import { Random } from '../src/core/random';
import { HALF_WIDTH, MAX_Y, MIN_Y, xOf } from '../src/game/course';
import type { Controls, Flight } from '../src/game/flight';
import { GIANT_FLIGHT } from '../src/game/giant';
import { hazardPosition, isCurtain } from '../src/game/hazards';

export interface Skill {
  /** Seconds until something seen changes what the hands do. */
  reaction: number;
  /** Spread of the moment of a throw, seconds. */
  timing: number;
  /** How far from the wanted line is good enough, metres. */
  sloppy: number;
  /** Seconds ahead in which dangers are noticed. */
  sight: number;
  /** Share of dangers that are not noticed or judged wrongly. */
  lapse: number;
}

export const SKILLS = {
  child: { reaction: 0.42, timing: 0.16, sloppy: 1.9, sight: 0.9, lapse: 0.24 },
  beginner: { reaction: 0.3, timing: 0.11, sloppy: 1.4, sight: 1.2, lapse: 0.13 },
  regular: { reaction: 0.22, timing: 0.07, sloppy: 0.9, sight: 1.6, lapse: 0.06 },
} satisfies Record<string, Skill>;

/**
 * Flies with arrow keys like a person: sees the next marked chimney and the next danger, reacts
 * late, stops steering when the line is about right and throws a little too early or too late.
 */
export const human = (skill: Skill, seed: number): ((flight: Flight) => Controls) => {
  const random = Random.for(seed, 555);
  const spread = (): number => (random.next() + random.next() + random.next() - 1.5) * 1.15;
  const seen: { x: number; y: number }[] = [];
  const missed = new Map<number, boolean>();
  const misses = (id: number): boolean => {
    if (!missed.has(id)) missed.set(id, random.chance(skill.lapse));
    return missed.get(id)!;
  };
  let green = -1;
  let target = -1;
  let error = 0;
  let pressed = 0;
  return (flight) => {
    const wanted = { x: flight.x, y: 14 };
    const next = flight.course
      .targetsUpTo(flight.s + 200)
      .find(({ target: chimney }) => chimney!.s > flight.aim.s - 6 && !flight.deliveredIds.has(chimney!.id))?.target;
    const { giant } = flight;
    if (giant && !giant.warm) wanted.x = giant.x(0.35);
    else if (flight.aim.crown !== null) wanted.x = flight.crown!.x(flight.time);
    else if (next) wanted.x = xOf(next, flight.s);
    // The arrows say over or under.
    const curtain = flight.rules.calm ? undefined : flight.course.curtains.find(({ s }) => s > flight.s - 3 && s < flight.s + flight.speed * skill.sight * 1.4);
    if (curtain) wanted.y = curtain.high ? 12 : 19.5;
    // A detour around the first danger on the line, back to the line when it is behind.
    for (const index of [0, 1]) {
      for (const hazard of flight.course.chunk(Math.floor(flight.s / 80) + index).hazards) {
        const ahead = hazard.s - flight.s;
        if (ahead < -2 || ahead > flight.speed * skill.sight || hazard.kind === 'snowman' || isCurtain(hazard) || misses(hazard.id)) continue;
        const { x } = hazardPosition(hazard, flight.time);
        if (hazard.kind === 'arch') wanted.x = clamp(wanted.x, x - 4, x + 4);
        // When it stands right in front of the chimney, nobody crosses its way: they wait on the side where they are.
        else if (Math.abs(x - wanted.x) < 5.2) wanted.x = x + ((hazard.blocks ? flight.x : wanted.x) >= x ? 5.2 : -5.2);
      }
    }
    for (const ball of flight.snowballs) {
      const eta = (ball.s - flight.s) / (flight.speed - ball.vs);
      if (eta < 0 || eta > skill.sight * 0.7 || misses(-ball.id)) continue;
      const x = ball.x + ball.vx * eta;
      if (Math.abs(x - wanted.x) < 3) wanted.x = x + (wanted.x >= x && x < 12 ? 3 : -3);
    }
    seen.push({ x: clamp(wanted.x, -HALF_WIDTH, HALF_WIDTH), y: clamp(wanted.y, MIN_Y, MAX_Y) });
    const now = seen.length > skill.reaction * 60 ? seen.shift()! : { x: flight.x, y: flight.y };
    const key = (gap: number): number => (Math.abs(gap) < skill.sloppy ? 0 : Math.sign(gap));

    let throwing = false;
    if (flight.aim.giant !== null) {
      throwing = flight.time > pressed + 0.75 && Math.abs(flight.x - flight.giant!.x(GIANT_FLIGHT)) < 4.5;
      if (throwing) pressed = flight.time + spread() * 0.2;
    } else if (flight.aim.crown !== null) {
      // Waits for the ring to turn green and is late by the reaction.
      if (!flight.aim.crown) green = -1;
      else if (green < 0) green = flight.time + skill.reaction + spread() * skill.timing;
      throwing = green > 0 && flight.time >= green;
    } else if (next) {
      if (next.id !== target) {
        target = next.id;
        error = spread() * skill.timing;
        pressed = 0;
      }
      // Knows roughly when the ring will be there, but only throws when the line looks right.
      if (!pressed && flight.aim.s >= next.s + error * flight.speed && Math.abs(xOf(next, flight.s) - flight.x) < 3) {
        throwing = true;
        pressed = 1;
      }
    }
    return { x: key(now.x - flight.x), y: key(now.y - flight.y), goal: null, throwing };
  };
};
