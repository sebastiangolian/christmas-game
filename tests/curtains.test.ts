import { expect, it } from 'vitest';
import { nightOf } from '../src/game/challenge';
import { CHUNK, Course, MAX_Y, MIN_Y } from '../src/game/course';
import { dailyFlight } from '../src/game/daily';
import { Flight } from '../src/game/flight';
import { CURTAIN, distanceTo, hazardShapes, isCurtain } from '../src/game/hazards';
import { daringNight, NIGHTS, type Night } from '../src/game/nights';
import { autopilot } from '../src/game/pilot';
import { RULES } from '../src/game/rules';
import { fly } from './helpers';

const city = NIGHTS.find(({ id }) => id === 'city')!;
const clouds = NIGHTS.find(({ id }) => id === 'clouds')!;
const BOTH = [city, clouds];
const hitsOf = ({ mishaps: { hits } }: Flight) => ({ low: (hits.lanternsLow ?? 0) + (hits.bankLow ?? 0), high: (hits.lanternsHigh ?? 0) + (hits.bankHigh ?? 0) });
const seedsOf = ({ seed }: Night) => [seed, 1, 2, 3, 5, 6, 7];
const all = (course: Course, length: number) => Array.from({ length: Math.ceil(length / CHUNK) }, (_, i) => course.chunk(i));

it.each(BOTH)('curtains hang over $name, high and low in turn, with nothing else near them', (night) => {
  for (const seed of seedsOf(night)) {
    const course = new Course(night, seed);
    const { curtains } = course;
    expect(curtains.length, String(seed)).toBeGreaterThanOrEqual(4);
    curtains.forEach(({ high }, i) => expect(high).toBe(i % 2 === 0));
    const hazards = all(course, night.length).flatMap((chunk) => chunk.hazards);
    expect(hazards.filter(isCurtain).map(({ s }) => s)).toEqual(curtains.map(({ s }) => s));
    for (const { s } of curtains) expect(hazards.filter((hazard) => !isCurtain(hazard) && Math.abs(hazard.s - s) < 40)).toEqual([]);
  }
});

it.each(BOTH)('the stars of $name lead through every one of them', (night) => {
  for (const seed of seedsOf(night)) {
    const course = new Course(night, seed);
    const chunks = all(course, night.length);
    const curtains = chunks.flatMap(({ hazards }) => hazards.filter(isCurtain));
    for (const curtain of curtains) {
      const [shape] = hazardShapes(curtain, 0);
      // Also for somebody who is a little late with the height.
      for (let off = -8; off <= 8; off += 2) {
        const { x, y } = course.guide(curtain.s + off);
        expect(distanceTo({ ...shape!, s: curtain.s + off } as typeof shape & object, x, y, curtain.s + off)).toBeGreaterThan(2);
      }
    }
    const flight = new Flight(night, seed);
    fly(flight, autopilot);
    expect(hitsOf(flight), String(seed)).toEqual({ low: 0, high: 0 });
  }
});

it.each(BOTH)('height matters in $name: whoever never changes it flies into half of them', (night) => {
  for (const [y, half] of [[14, 'low'], [18, 'high']] as const) {
    const flight = new Flight(night, night.seed, { ...RULES.classic, hearts: 99 });
    fly(flight, (now) => {
      const { goal, ...rest } = autopilot(now);
      return { ...rest, goal: { x: goal!.x, y } };
    });
    expect(hitsOf(flight)[half], half).toBeGreaterThanOrEqual(2);
  }
  // Both halves are wide enough for a sleigh.
  expect(CURTAIN.high - 1.5 - MIN_Y).toBeGreaterThan(4);
  expect(MAX_Y - CURTAIN.low - 1.5).toBeGreaterThan(4);
});

it.each(BOTH)('they hang on a daring flight over $name too', (night) => {
  const daring = daringNight(night);
  const flight = new Flight(daring, daring.seed, RULES.daring);
  expect(flight.course.curtains.length).toBeGreaterThanOrEqual(4);
  fly(flight, autopilot);
  expect(hitsOf(flight)).toEqual({ low: 0, high: 0 });
});

it.each(BOTH)('small children fly straight through those of $name, and older courses have none', (night) => {
  const flight = new Flight(night, night.seed, RULES.gentle);
  fly(flight, (now) => {
    const { goal, ...rest } = autopilot(now);
    return { ...rest, goal: { x: goal!.x, y: 14 } };
  });
  expect(hitsOf(flight)).toEqual({ low: 0, high: 0 });
  expect(new Course(nightOf(night.id)!, night.seed).curtains).toEqual([]);
  expect(new Course(nightOf(`${night.id}-2`)!, night.seed).curtains).not.toEqual([]);
  // Today is the flight that everybody else has flown since the morning.
  for (const day of ['2026-12-01', '2026-12-25', '2026-12-26']) expect(dailyFlight(day).night.curtains, day).toBeUndefined();
});
