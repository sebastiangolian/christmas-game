import { clamp } from '../core/math';
import { HALF_WIDTH, MAX_Y, MIN_Y } from './course';
import type { Controls, Flight } from './flight';
import { GIANT_FLIGHT } from './giant';
import { distanceTo, hazardShapes } from './hazards';

/** Flies by itself: for the scene behind the menu and to check that every night can be finished. */
export const autopilot = (flight: Flight): Controls => {
  const path = flight.course.guide(flight.s + flight.speed * 0.12);
  const goal = { x: path.x - flight.gust / 5.5, y: path.y };
  const { giant } = flight;
  if (giant && !giant.warm) goal.x = giant.x(GIANT_FLIGHT + 0.15);
  const lookAhead = flight.s + flight.speed * 0.9;
  for (const index of [0, 1]) {
    for (const hazard of flight.course.chunk(Math.floor(flight.s / 80) + index).hazards) {
      if (hazard.s < flight.s - 3 || hazard.s > lookAhead) continue;
      for (const shape of hazardShapes(hazard, flight.time + 0.4)) {
        const room = distanceTo(shape, goal.x, goal.y, hazard.s);
        if (room < 2.4) goal.x += (goal.x >= shape.x ? 1 : -1) * (2.4 - room);
      }
    }
  }
  for (const ball of flight.snowballs) {
    const eta = (ball.s - flight.s) / (flight.speed - ball.vs);
    if (eta < 0 || eta > 1) continue;
    const side = ball.x + ball.vx * eta;
    const room = Math.abs(side - goal.x);
    if (room < 2.6) goal.x += (goal.x >= side && side < HALF_WIDTH - 2.6 ? 1 : -1) * (2.6 - room);
  }
  const { target, perfect, s } = flight.aim;
  return {
    x: 0,
    y: 0,
    goal: { x: clamp(goal.x, -HALF_WIDTH, HALF_WIDTH), y: clamp(goal.y, MIN_Y, MAX_Y) },
    throwing: flight.aim.giant ?? (target !== null && (perfect || s >= target.s)),
  };
};
