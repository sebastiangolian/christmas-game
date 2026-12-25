import { expect, it } from 'vitest';
import { CHUNK, Course, HALF_WIDTH, MAX_Y, MIN_Y } from '../src/game/course';
import { dailyFlight } from '../src/game/daily';
import { Flight, type FlightEvent } from '../src/game/flight';
import { AHEAD, isDropped, magpieAt, theftFor } from '../src/game/magpie';
import { ENDLESS, NIGHTS, type Night } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';

const visited = NIGHTS.filter(({ magpieAt: at }) => at !== undefined);

/** Follows the good line and leaves it for the lost presents. */
const chase = (night: Night, seed = night.seed) => {
  const flight = new Flight(night, seed);
  const events: FlightEvent[] = [];
  while (flight.phase === 'flying' && !events.some(({ type }) => type === 'magpie-gone')) {
    const controls = autopilot(flight);
    const next = flight.theft?.loot.find((loot) => loot.s > flight.s && !flight.caughtLoot.has(loot.id));
    if (next && next.s - flight.s < 18 && isDropped(next, flight.s)) controls.goal = { x: next.x, y: next.y };
    flight.step(controls);
    events.push(...flight.drainEvents());
  }
  return { flight, events };
};

it.each(visited)('$name: every stolen present can be caught without losing a chimney', (night) => {
  const { flight, events } = chase(night);
  expect(events.at(-1)).toMatchObject({ type: 'magpie-gone', count: events.filter(({ type }) => type === 'caught').length, points: 1000 });
  expect(events.filter(({ type }) => type === 'magpie')).toHaveLength(1);
  expect(events.filter(({ type }) => type === 'passed').length).toBeLessThanOrEqual(2);
  // The pilot is no better at avoiding toys than without her.
  const calm = new Flight(night, night.seed);
  while (calm.s < flight.s) calm.step(autopilot(calm));
  expect(flight.hits).toBeLessThanOrEqual(calm.hits);
});

it('drops presents where the sleigh can fly and nothing else is', () => {
  for (const night of [...visited, ENDLESS]) for (let seed = 1; seed < 60; seed++) {
    const course = new Course(night, seed);
    const { loot, from, to } = theftFor(course, 0)!;
    expect(loot.length, `${night.id} ${seed}`).toBeGreaterThanOrEqual(3);
    for (const { x, y, s } of loot) {
      expect(Math.abs(x)).toBeLessThan(HALF_WIDTH);
      expect(y).toBeGreaterThan(MIN_Y);
      expect(y).toBeLessThan(MAX_Y);
      expect(s).toBeGreaterThan(from + AHEAD);
      expect(s).toBeLessThan(to);
      for (const hazard of course.chunk(Math.floor(s / CHUNK)).hazards) expect(Math.abs(hazard.s - s) > 12 || Math.abs(hazard.x - x) > 7).toBe(true);
    }
  }
});

it('loses every present on her way and flies without a jump', () => {
  const theft = theftFor(new Course(visited[0]!, 10), 0)!;
  let before = magpieAt(theft, theft.from)!;
  for (let s = theft.from + 0.5; s <= theft.to; s += 0.5) {
    const now = magpieAt(theft, s)!;
    expect(Math.hypot(now.x - before.x, now.y - before.y)).toBeLessThan(1.6);
    before = now;
  }
  for (const loot of theft.loot) {
    const at = magpieAt(theft, loot.s - AHEAD)!;
    expect(Math.hypot(at.x - loot.x, at.y - loot.y)).toBeLessThan(3.2);
  }
  expect(magpieAt(theft, theft.from - 1)).toBeNull();
  expect(magpieAt(theft, theft.to + 1)).toBeNull();
});

it('comes again on an endless night, and once on every other', () => {
  const endless = new Course(ENDLESS, 3);
  expect(theftFor(endless, 1)!.from).toBeGreaterThan(theftFor(endless, 0)!.to + 1000);
  expect(new Set([0, 1, 2].flatMap((visit) => theftFor(endless, visit)!.loot.map(({ id }) => id))).size).toBeGreaterThan(9);
  expect(theftFor(new Course(visited[0]!, 1), 1)).toBeNull();
  expect(theftFor(new Course(NIGHTS[0]!, 1), 0)).toBeNull();
});

it('is gone before the tree of every flight', () => {
  const days = Array.from({ length: 60 }, (_, i) => dailyFlight(`2027-0${1 + Math.floor(i / 28)}-${String(1 + (i % 28)).padStart(2, '0')}`).night);
  for (const night of [...visited, ...days]) if (night.magpieAt !== undefined) expect(theftFor(new Course(night, night.seed), 0)!.to, night.name).toBeLessThan(night.length - 60);
});
