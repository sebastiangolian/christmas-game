import { expect, it } from 'vitest';
import { CHUNK, Course, FEAST } from '../src/game/course';
import { DAWN } from '../src/game/dawn';
import { Flight } from '../src/game/flight';
import { ENDLESS, LAND_LENGTH, landAt } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { DAWN_RULES } from '../src/game/rules';
import { fly } from './helpers';

it('Endless Night has jellies, buoys and houses full of elves in their own lands', () => {
  for (const seed of [1, 2, 3, 4]) {
    const course = new Course(ENDLESS, seed);
    const parts = Array.from({ length: (14 * LAND_LENGTH) / CHUNK }, (_, i) => course.chunk(i));
    const kinds = new Set<string>();
    for (const { index, spots } of parts) for (const { kind, s } of spots) {
      kinds.add(kind);
      expect(Math.floor(s / CHUNK)).toBe(index);
      expect(landAt(ENDLESS, s).land).toBe(kind === 'jelly' ? 'candy' : 'harbour');
      // None near the border, so that everybody around it asks the right part.
      expect(s % LAND_LENGTH).toBeGreaterThan(80);
      expect(s % LAND_LENGTH).toBeLessThan(LAND_LENGTH - 160);
    }
    expect(kinds.size, String(seed)).toBe(2);
    const houses = course.targetsUpTo(14 * LAND_LENGTH);
    const feasts = houses.filter(({ target }) => target!.feast);
    expect(feasts.length, String(seed)).toBeGreaterThan(2);
    for (const { s, target } of feasts) {
      expect(landAt(ENDLESS, s).land).toBe('pole');
      expect(houses[target!.id + 1]!.s - s).toBeGreaterThan(FEAST.room);
    }
  }
});

it('is the same course, however far somebody looks ahead', () => {
  const [near, far] = [new Course(ENDLESS, 7), new Course(ENDLESS, 7)];
  far.targetsUpTo(20000);
  far.spotsAt(9 * LAND_LENGTH + 5);
  for (let i = 0; i < 150; i++) expect(near.chunk(i)).toEqual(far.chunk(i));
});

it('the fog of the harbour comes and goes with it, and the lamps lift it', () => {
  const flight = new Flight(ENDLESS, 1);
  const at = (s: number): number => ((flight.s = s), flight.air);
  const harbour = 4 * LAND_LENGTH;
  expect(at(harbour - 1)).toBe(0);
  expect(at(harbour + 60)).toBeCloseTo(-0.5);
  expect(at(harbour + 500)).toBe(-1);
  for (const { id } of flight.course.spotsAt(harbour)) flight.lit.add(id);
  expect(at(harbour + 500)).toBe(1);
  expect(at(harbour + LAND_LENGTH - 1)).toBeCloseTo(0, 1);
  // The next harbour is dark again.
  expect(at(harbour + 7 * LAND_LENGTH + 500)).toBe(-1);
});

it('in a race against the dawn a jelly and a buoy buy a second', () => {
  for (const kind of ['jelly', 'buoy'] as const) {
    const flight = new Flight(ENDLESS, 1, DAWN_RULES);
    const spot = Array.from({ length: 7 }, (_, i) => flight.course.spotsAt(i * LAND_LENGTH)).flat().find((item) => item.kind === kind)!;
    Object.assign(flight, { s: spot.s - 25, x: spot.x, y: 11 });
    flight.dawn!.left = 20;
    const events = fly(flight, (now) => ({ ...autopilot(now), throwing: false, goal: { x: spot.x, y: 10.5 } }), 1.2);
    expect(events.some(({ type }) => type === (kind === 'jelly' ? 'bounce' : 'lit')), kind).toBe(true);
    expect(events.flatMap((event) => (event.type === 'time' ? [event.seconds] : [])), kind).toContain(DAWN.treat);
  }
});
