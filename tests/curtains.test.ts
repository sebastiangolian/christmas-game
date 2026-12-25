import { expect, it } from 'vitest';
import { nightOf } from '../src/game/challenge';
import { CHUNK, Course, MAX_Y, MIN_Y } from '../src/game/course';
import { dailyFlight } from '../src/game/daily';
import { Flight } from '../src/game/flight';
import { CURTAIN, distanceTo, hazardShapes, isCurtain } from '../src/game/hazards';
import { daringNight, NIGHTS } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { RULES } from '../src/game/rules';
import { fly } from './helpers';

const city = NIGHTS.find(({ id }) => id === 'city')!;
const SEEDS = [city.seed, 1, 2, 3, 4, 5, 6, 7];
const all = (course: Course, length: number) => Array.from({ length: Math.ceil(length / CHUNK) }, (_, i) => course.chunk(i));

it('curtains of lanterns hang over Lantern City, high and low in turn, with nothing else near them', () => {
  for (const seed of SEEDS) {
    const course = new Course(city, seed);
    const { curtains } = course;
    expect(curtains.length, String(seed)).toBeGreaterThanOrEqual(4);
    curtains.forEach(({ high }, i) => expect(high).toBe(i % 2 === 0));
    const hazards = all(course, city.length).flatMap((chunk) => chunk.hazards);
    expect(hazards.filter(isCurtain).map(({ s }) => s)).toEqual(curtains.map(({ s }) => s));
    for (const { s } of curtains) expect(hazards.filter((hazard) => !isCurtain(hazard) && Math.abs(hazard.s - s) < 40)).toEqual([]);
  }
});

it('the stars lead through every one of them', () => {
  for (const seed of SEEDS) {
    const course = new Course(city, seed);
    const chunks = all(course, city.length);
    const curtains = chunks.flatMap(({ hazards }) => hazards.filter(isCurtain));
    for (const curtain of curtains) {
      const [shape] = hazardShapes(curtain, 0);
      // Also for somebody who is a little late with the height.
      for (let off = -8; off <= 8; off += 2) {
        const { x, y } = course.guide(curtain.s + off);
        expect(distanceTo({ ...shape!, s: curtain.s + off } as typeof shape & object, x, y, curtain.s + off)).toBeGreaterThan(2);
      }
    }
    const flight = new Flight(city, seed);
    fly(flight, autopilot);
    expect((flight.mishaps.hits.lanternsHigh ?? 0) + (flight.mishaps.hits.lanternsLow ?? 0), String(seed)).toBe(0);
  }
});

it('height matters: whoever never changes it flies into about half of them', () => {
  for (const [y, kind] of [[14, 'lanternsLow'], [18, 'lanternsHigh']] as const) {
    const flight = new Flight(city, city.seed, { ...RULES.classic, hearts: 99 });
    fly(flight, (now) => {
      const { goal, ...rest } = autopilot(now);
      return { ...rest, goal: { x: goal!.x, y } };
    });
    expect(flight.mishaps.hits[kind], kind).toBeGreaterThanOrEqual(2);
  }
  // Both halves are wide enough for a sleigh.
  expect(CURTAIN.high - 1.5 - MIN_Y).toBeGreaterThan(4);
  expect(MAX_Y - CURTAIN.low - 1.5).toBeGreaterThan(4);
});

it('small children fly straight through, and other courses have none', () => {
  const flight = new Flight(city, city.seed, RULES.gentle);
  fly(flight, (now) => {
    const { goal, ...rest } = autopilot(now);
    return { ...rest, goal: { x: goal!.x, y: 14 } };
  });
  expect(flight.mishaps.hits.lanternsLow).toBeUndefined();
  expect(new Course(daringNight(city), 5).curtains).toEqual([]);
  expect(new Course(nightOf('city')!, city.seed).curtains).toEqual([]);
  expect(new Course(nightOf('city-2')!, city.seed).curtains).not.toEqual([]);
  // Today is the flight that everybody else has flown since the morning.
  for (const day of ['2026-12-01', '2026-12-25', '2026-12-26']) expect(dailyFlight(day).night.curtains, day).toBeUndefined();
});
